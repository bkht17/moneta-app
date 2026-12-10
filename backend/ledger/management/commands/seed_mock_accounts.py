"""Mock student accounts with several months of realistic, invented data.

Each account gets a Kaspi Gold card (and a Halyk card for most), statements for the
last three full months and the current month so far, cash entered and every flagged
item answered, so the overview, history and month-to-month comparison all have data.
The last two accounts leave the current month as a draft, to try the review flow.

The statements are generated as text in the same layouts the parsers read and go
through the normal import, so the data looks exactly as if a student uploaded PDFs.
A fixed random seed per account keeps the data the same on every run.
"""

import os
import random
import re
from collections import Counter
from datetime import timedelta
from decimal import Decimal

from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone

from ledger.models import BankAccount, Review, ReviewFlag, StatementImport, Transaction
from ledger.parsers import parse_lines
from ledger.services.categories import category_for, kind_for
from ledger.services.ingest import fingerprint
from ledger.services.intake import month_end, submit
from ledger.services.reconcile import open_flags, resolve
from users.models import User

MOCK_DOMAIN = "moneta.test"
DRAFT_CURRENT_MONTH = {19, 20}

NAMES = [
    "Айгерим Сапарова",
    "Нурлан Ахметов",
    "Дана Касымова",
    "Ерасыл Бекович",
    "Алия Нурланова",
    "Тимур Жаксыбеков",
    "Камила Омарова",
    "Арман Серикбаев",
    "Мадина Ергалиева",
    "Данияр Кенжебаев",
    "Жанель Абдрахманова",
    "Санжар Тулегенов",
    "Асель Мухамеджанова",
    "Ильяс Каримов",
    "Томирис Есенова",
    "Алихан Рахимов",
    "Аружан Байжанова",
    "Бекзат Исмаилов",
    "Дильназ Сагинтаева",
    "Мирас Оспанов",
]
UNIVERSITIES = ["KBTU", "NU", "SDU", "AITU", "KazNU", "ENU", "Satbayev University"]
FRIENDS = ["Айдана С.", "Ерлан К.", "Мария П.", "Арсен Т.", "Жания Б.", "Олжас Н."]
PARENTS = ["Мама", "Папа", "Сестра"]

# (description, typical amount, spread, how many per month)
SPENDING = [
    ("MAGNUM CASH&CARRY", 6500, 0.5, (2, 5)),
    ("Small магазин", 2200, 0.6, (2, 6)),
    ("Galmart", 9000, 0.4, (0, 2)),
    ("Coffee Boom", 1300, 0.3, (2, 8)),
    ("Starbucks", 2400, 0.3, (0, 3)),
    ("Lanzhou cafe", 4200, 0.3, (0, 3)),
    ("Додо пицца", 5200, 0.3, (0, 2)),
    ("Glovo", 4800, 0.4, (1, 5)),
    ("Wolt", 5300, 0.4, (0, 3)),
    ("Yandex Go", 1700, 0.5, (3, 10)),
    ("Onay транспорт", 450, 0.2, (2, 8)),
    ("Copy centre KBTU", 900, 0.5, (0, 3)),
    ("Меломан book", 6800, 0.4, (0, 1)),
    ("Spotify", 2000, 0.0, (1, 1)),
    ("Yandex Plus", 1290, 0.0, (0, 1)),
    ("Beeline", 3500, 0.0, (1, 1)),
    ("Europharma аптека", 3100, 0.6, (0, 2)),
    ("LC Waikiki", 12000, 0.5, (0, 1)),
    ("Zara", 24000, 0.4, (0, 1)),
    ("Kinopark", 3200, 0.3, (0, 2)),
    ("Steam", 6500, 0.5, (0, 1)),
]


def mock_email(n):
    return f"student{n:02d}@{MOCK_DOMAIN}"


def tenge(amount, signed=True, spaced_sign=True):
    """26200 -> "- 26 200,00" (Kaspi) or "-26 200,00" (Halyk)."""
    whole = f"{abs(int(amount)):,}".replace(",", " ")
    text = f"{whole},00"
    if not signed:
        return text
    sign = "-" if amount < 0 else "+"
    if not spaced_sign:
        return text if amount > 0 else f"-{text}"
    return f"{sign} {text}"


def round_to(value, step=50):
    return max(step, int(round(value / step)) * step)


class Student:
    def __init__(self, n):
        self.n = n
        self.rng = random.Random(n * 7919)
        self.name = NAMES[(n - 1) % len(NAMES)]
        self.university = self.rng.choice(UNIVERSITIES)
        self.has_halyk = n % 5 != 0
        self.kaspi_last4 = f"{1000 + n * 37:04d}"[-4:]
        self.halyk_last4 = f"{5000 + n * 53:04d}"[-4:]
        # Some students spend a lot more than others.
        self.appetite = self.rng.uniform(0.6, 1.6)
        self.stipend = self.rng.choice([38000, 42000, 45000, 52000, 0])
        self.budget = round_to(self.rng.uniform(80000, 200000), 5000)

    def amount(self, typical, spread):
        value = typical * self.appetite * self.rng.uniform(1 - spread, 1 + spread)
        return round_to(value)

    def month_rows(self, month, last_day):
        """(day, signed amount, operation, details) for Kaspi and Halyk rows."""
        days = list(range(1, last_day + 1))
        kaspi, halyk = [], []

        if self.stipend and last_day >= 2:
            kaspi.append(
                (2, self.stipend, "Пополнение", f"Стипендия {self.university}")
            )
        if last_day >= 5:
            parent = self.rng.choice(PARENTS)
            # Last-name initial, or the first letter for a one-word name.
            parts = self.name.split()
            initial = (parts[1] if len(parts) > 1 else parts[0] if parts else "X")[0]
            kaspi.append(
                (
                    self.rng.randint(1, min(5, last_day)),
                    round_to(self.rng.uniform(30000, 90000), 1000),
                    "Перевод",
                    f"{parent} {initial}.",
                )
            )

        for description, typical, spread, (low, high) in SPENDING:
            # The current month is only partly over: fewer purchases so far.
            count = round(self.rng.randint(low, high) * last_day / 30)
            if high and not low and count == 0 and self.rng.random() < 0.3:
                count = 1
            for _ in range(count):
                row = (
                    self.rng.choice(days),
                    -self.amount(typical, spread),
                    "Покупка",
                    description,
                )
                if self.has_halyk and self.rng.random() < 0.3:
                    halyk.append(row)
                else:
                    kaspi.append(row)

        if self.rng.random() < 0.6:
            kaspi.append(
                (
                    self.rng.choice(days),
                    -round_to(self.rng.uniform(3000, 15000), 500),
                    "Перевод",
                    self.rng.choice(FRIENDS),
                )
            )
        if self.rng.random() < 0.4:
            kaspi.append(
                (
                    self.rng.choice(days),
                    -round_to(self.rng.uniform(5000, 20000), 1000),
                    "Снятие",
                    "Банкомат Kaspi Bank",
                )
            )
        if self.has_halyk and last_day >= 5:
            # Money moved to the student's own Halyk card: MONETA asks about it.
            day = self.rng.randint(3, min(10, last_day))
            moved = round_to(self.rng.uniform(10000, 25000), 1000)
            kaspi.append((day, -moved, "Перевод", f"Halyk Bank *{self.halyk_last4}"))
            halyk.append((day, moved, "Пополнение", "Пополнение с карты Kaspi"))
        return sorted(kaspi), sorted(halyk)

    def kaspi_lines(self, month, last_day, rows):
        yy, mm = f"{month.year % 100:02d}", f"{month.month:02d}"
        return [
            "АО «Kaspi Bank»",
            f"ВЫПИСКА по Kaspi Gold за период с 01.{mm}.{yy} по {last_day:02d}.{mm}.{yy}",
            self.name,
            f"Номер карты: *{self.kaspi_last4}",
            "Дата Сумма Операция Детали",
            *[
                f"{day:02d}.{mm}.{yy} {tenge(amount)} ₸ {op} {details}"
                for day, amount, op, details in rows
            ],
        ]

    def halyk_lines(self, month, last_day, rows):
        year, mm = month.year, f"{month.month:02d}"
        lines = [
            "АО «Народный сберегательный банк Казахстана» Halyk Bank",
            "Выписка по карточному счету",
            f"за период с 01.{mm}.{year} по {last_day:02d}.{mm}.{year}",
            f"Карта: Visa *{self.halyk_last4}",
            "Дата проведения операции Дата обработки операции Описание операции "
            "Сумма операции Валюта операции Приход Расход Комиссия № карточки",
        ]
        credit_total = debit_total = 0
        for day, amount, _op, details in rows:
            processed = min(day + 1, last_day)
            credit = amount if amount > 0 else 0
            debit = -amount if amount < 0 else 0
            credit_total += credit
            debit_total += debit
            lines.append(
                f"{day:02d}.{mm}.{year} {processed:02d}.{mm}.{year} {details} "
                f"{tenge(amount, spaced_sign=False)} KZT {tenge(credit, signed=False)} "
                f"{tenge(debit, signed=False)} 0,00 *{self.halyk_last4}"
            )
        lines.append(
            f"Итого: приход {tenge(credit_total, signed=False)} "
            f"расход {tenge(debit_total, signed=False)}"
        )
        return lines


def bulk_import(account, parsed, file_name, review):
    """import_statement for a brand-new account, in a few queries instead of one per
    row: the deploy build runs far from the database, where each query costs ~0.1 s.
    Kinds, categories and fingerprints come from the same rules as a real upload."""
    statement = StatementImport.objects.create(
        account=account,
        review=review,
        period_start=parsed.period_start,
        period_end=parsed.period_end,
        file_name=file_name,
        row_count=len(parsed.rows),
        new_rows=len(parsed.rows),
        layout=parsed.layout,
    )
    seen = Counter()
    rows = []
    for row in parsed.rows:
        identity = (row.booked_on, row.amount, row.description.lower())
        occurrence = seen[identity]
        seen[identity] += 1
        kind = kind_for(row.operation, row.amount, row.description)
        rows.append(
            Transaction(
                account=account,
                statement=statement,
                booked_on=row.booked_on,
                amount=row.amount,
                operation=row.operation,
                description=row.description,
                kind=kind,
                category=category_for(kind, row.description),
                fingerprint=fingerprint(parsed.bank, row, occurrence),
            )
        )
    Transaction.objects.bulk_create(rows)
    return statement


def months_to_seed(today):
    """The last three full months and the current one, if at least a day has passed."""
    current = today.replace(day=1)
    months = []
    for back in (3, 2, 1):
        first = current
        for _ in range(back):
            first = (first - timedelta(days=1)).replace(day=1)
        months.append((first, month_end(first).day))
    if today.day > 1:
        months.append((current, today.day - 1))
    return months


def answer_flag(flag):
    """What the student would say: only the Kaspi -> Halyk move is their own."""
    if flag.type == ReviewFlag.Type.POSSIBLE_DUPLICATE:
        return ReviewFlag.Resolution.KEEP_BOTH
    if "halyk" in flag.first.description.lower():
        return ReviewFlag.Resolution.OWN_TRANSFER
    return ReviewFlag.Resolution.NOT_OWN_TRANSFER


def ensure_accounts(user, student):
    """Reuse the user's own Kaspi/Halyk accounts or create them from the profile."""
    kaspi = user.accounts.filter(bank="kaspi").first() or BankAccount.objects.create(
        user=user, bank="kaspi", label="Kaspi Gold", last4=student.kaspi_last4
    )
    halyk = None
    if student.has_halyk:
        halyk = user.accounts.filter(
            bank="halyk"
        ).first() or BankAccount.objects.create(
            user=user, bank="halyk", label="Halyk card", last4=student.halyk_last4
        )
    return kaspi, halyk


def seed_user(user, student, today, draft_current=False, skip_existing_months=False):
    """Give an existing user the standard months of statements and finished reviews.

    With skip_existing_months a month the user already has is left untouched, so this
    is safe to re-run on a real account. Returns the number of months added.
    """
    kaspi, halyk = ensure_accounts(user, student)
    accounts = [account for account in (kaspi, halyk) if account]
    added = 0
    for month, last_day in months_to_seed(today):
        if skip_existing_months and Review.objects.filter(user=user, month=month):
            continue
        kaspi_rows, halyk_rows = student.month_rows(month, last_day)
        review = Review.objects.create(
            user=user, month=month, budget_kzt=Decimal(student.budget)
        )
        review.accounts.set(accounts)
        stamp = month.strftime("%Y_%m")
        bulk_import(
            kaspi,
            parse_lines(student.kaspi_lines(month, last_day, kaspi_rows)),
            f"kaspi_gold_{stamp}.pdf",
            review,
        )
        if halyk:
            # A Halyk statement needs at least one row; a quiet month gets a coffee.
            halyk_rows = halyk_rows or [(1, -1200, "Покупка", "Coffee Boom")]
            bulk_import(
                halyk,
                parse_lines(student.halyk_lines(month, last_day, halyk_rows)),
                f"halyk_card_{stamp}.pdf",
                review,
            )
        added += 1

        if month == today.replace(day=1) and draft_current:
            continue
        cash = round_to(student.rng.uniform(0, 15000), 500)
        errors = submit(review, cash)
        if errors:
            raise CommandError(f"{user.email} {month:%Y-%m}: {errors}")
        for flag in open_flags(review):
            resolve(flag, answer_flag(flag))
    return added


class Command(BaseCommand):
    help = (
        "Create mock students student01..NN@moneta.test with several months of "
        "imported statements and finished reviews."
    )

    def add_arguments(self, parser):
        parser.add_argument("--count", type=int, default=20)
        parser.add_argument(
            "--password",
            default=os.environ.get("MOCK_PASSWORD", ""),
            help="One password for every mock account. Defaults to the "
            "MOCK_PASSWORD environment variable.",
        )
        parser.add_argument(
            "--if-missing",
            action="store_true",
            help="Keep existing mock accounts and their data, only resetting the "
            "password if it differs. Used on every deploy.",
        )
        parser.add_argument(
            "--skip-without-password",
            action="store_true",
            help="Do nothing instead of failing when no password is given, so a "
            "build without MOCK_PASSWORD still succeeds.",
        )
        parser.add_argument(
            "--prune",
            action="store_true",
            help="Delete mock accounts studentNN@moneta.test whose number is above "
            "--count, so lowering the count removes the extras (and their data).",
        )

    def handle(self, *args, **options):
        password = options["password"]
        if not password:
            if options["skip_without_password"]:
                self.stdout.write("MOCK_PASSWORD is not set; no mock accounts created.")
                return
            raise CommandError("Pass --password or set MOCK_PASSWORD.")

        today = timezone.localdate()
        created = kept = 0
        for n in range(1, options["count"] + 1):
            email = mock_email(n)
            existing = User.objects.filter(email=email).first()
            if existing and options["if_missing"]:
                if not existing.check_password(password):
                    existing.set_password(password)
                    existing.is_active = True
                    existing.save(update_fields=["password", "is_active"])
                kept += 1
                continue
            if existing:
                existing.delete()
            self.create_student(Student(n), email, password, today)
            created += 1

        pruned = self.prune_extras(options["count"]) if options["prune"] else 0
        pruned_note = f", {pruned} pruned" if options["prune"] else ""
        self.stdout.write(
            self.style.SUCCESS(
                f"Mock accounts: {created} created, {kept} kept{pruned_note} "
                f"(student01..student{options['count']:02d}@{MOCK_DOMAIN})."
            )
        )

    def prune_extras(self, count):
        """Delete studentNN@moneta.test whose number is greater than count."""
        pattern = re.compile(r"^student(\d+)@" + re.escape(MOCK_DOMAIN) + r"$")
        pruned = 0
        mock_users = User.objects.filter(
            email__startswith="student", email__endswith=f"@{MOCK_DOMAIN}"
        )
        for user in mock_users:
            match = pattern.match(user.email)
            if match and int(match.group(1)) > count:
                user.delete()
                pruned += 1
        return pruned

    @transaction.atomic
    def create_student(self, student, email, password, today):
        user = User.objects.create_user(email, password, full_name=student.name)
        seed_user(user, student, today, draft_current=student.n in DRAFT_CURRENT_MONTH)
