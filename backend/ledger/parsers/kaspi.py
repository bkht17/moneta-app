"""Kaspi Gold statement in Russian ("Выписка по Kaspi Gold"), Kazakh ("Kaspi Gold
бойынша үзінді көшірме") or English ("Kaspi Gold balance statement").

Expected table rows, one per line after text extraction:
    02.10.25  + 42 000,00 ₸  Пополнение     С карты другого банка
    03.10.25  - 6 200,00 ₸   Покупка        MAGNUM CASH&CARRY
    03.10.25  - 6 200,00 ₸   Purchases      MAGNUM CASH&CARRY
    05.10.25  + 9 000,00 ₸   Replenishment  At Kaspi ATM

Kazakh and English operation names are mapped to the Russian ones the rest of the
app uses.
"""

import re
from collections import defaultdict
from decimal import Decimal

from .base import (
    AMOUNT_RE,
    ParsedRow,
    ParsedStatement,
    StatementError,
    TotalsMismatch,
    check_unreadable,
    find_period,
    format_tenge,
    looks_like_row,
    mask_numbers,
    parse_amount,
    parse_date,
    squash,
)

LAYOUT = "kaspi-gold-v1"
ROW_DATE_RE = r"\d{2}\.\d{2}\.\d{2}"
OPERATION_RE = (
    r"(?P<op>Покупки|Покупка|Пополнения|Пополнение|Переводы|Перевод|Снятия|Снятие|Разное"
    r"|Purchases|Purchase|Replenishments|Replenishment|Transfers|Transfer"
    r"|Withdrawals|Withdrawal|Others|Other"
    r"|Сатып алу|Толықтыру|Аударымдар|Аударым|Ақша шешу|Ақша алу|Шешу|Әртүрлі|Басқа)\b"
)
ROW_RE = re.compile(
    # The tenge sign is optional: some PDF fonts lack the glyph and extract it as "\x00".
    rf"^(?P<date>{ROW_DATE_RE})\s+(?P<amount>{AMOUNT_RE})\s*(?:₸|KZT|[^\w\s])?\s+"
    rf"{OPERATION_RE}\s*(?P<details>.*)$"
)
# The summary block at the top of the statement: "Покупки - 10 800,00 ₸".
# A real statement puts two columns on one line, e.g.
# "Пополнения + 51 820,00 ₸ Другие пополнения 0,00 ₸", so text may follow the amount.
TRAILING_COLUMN = r"(?:\s+[^\d\s+\-−].*)?"
SUMMARY_RE = re.compile(
    rf"^{OPERATION_RE}\s*:?\s+(?P<amount>{AMOUNT_RE})\s*(?:₸|KZT|[^\w\s])?{TRAILING_COLUMN}$"
)
# "Доступно на 09.11.26 + 15 251,80 ₸": the balance at the start and end of the period.
BALANCE_RE = re.compile(
    rf"^(?:Доступно на|Available as of|Қолжетімді)\s+(?P<date>{ROW_DATE_RE})\s*:?\s+"
    rf"(?P<amount>{AMOUNT_RE})\s*(?:₸|KZT|[^\w\s])?{TRAILING_COLUMN}$",
    re.IGNORECASE,
)
CARD_RE = re.compile(
    r"(?:номер карты|карта|card number)\D{0,20}\*+\s?(\d{4})", re.IGNORECASE
)
OPERATIONS = {
    "Покупки": "Покупка",
    "Пополнения": "Пополнение",
    "Переводы": "Перевод",
    "Снятия": "Снятие",
    "Purchases": "Покупка",
    "Purchase": "Покупка",
    "Replenishments": "Пополнение",
    "Replenishment": "Пополнение",
    "Transfers": "Перевод",
    "Transfer": "Перевод",
    "Withdrawals": "Снятие",
    "Withdrawal": "Снятие",
    "Others": "Разное",
    "Other": "Разное",
    "Сатып алу": "Покупка",
    "Толықтыру": "Пополнение",
    "Аударымдар": "Перевод",
    "Аударым": "Перевод",
    "Ақша шешу": "Снятие",
    "Ақша алу": "Снятие",
    "Шешу": "Снятие",
    "Әртүрлі": "Разное",
    "Басқа": "Разное",
}
HEADERS = (
    re.compile(r"выписка\s+по\s+kaspi\s+gold", re.IGNORECASE),
    re.compile(r"kaspi\s+gold\s+balance\s+statement", re.IGNORECASE),
    re.compile(r"kaspi\s+gold\s+бойынша\s+үзінді\s+көшірме", re.IGNORECASE),
)


def matches(text):
    return any(header.search(text) for header in HEADERS)


def parse(lines):
    start, end = find_period(lines)
    statement = ParsedStatement(
        bank="kaspi", layout=LAYOUT, period_start=start, period_end=end
    )
    summary = {}
    balances = {}
    unreadable = []
    for line in lines:
        if not statement.last4:
            card = CARD_RE.search(line)
            if card:
                statement.last4 = card.group(1)
        text = squash(line)
        row = ROW_RE.match(text)
        if not row:
            balance = BALANCE_RE.match(text)
            if balance:
                balances[parse_date(balance["date"])] = parse_amount(balance["amount"])
                continue
            total = SUMMARY_RE.match(text)
            if total:
                summary[OPERATIONS.get(total["op"], total["op"])] = (
                    total["op"],
                    parse_amount(total["amount"]),
                )
            elif looks_like_row(text, ROW_DATE_RE):
                unreadable.append(text[:8])
            continue
        operation = OPERATIONS.get(row["op"], row["op"])
        statement.rows.append(
            ParsedRow(
                booked_on=parse_date(row["date"]),
                amount=parse_amount(row["amount"]),
                operation=operation,
                description=mask_numbers(squash(row["details"])),
            )
        )
    check_unreadable(unreadable, "Kaspi")
    if not statement.rows and not _says_no_operations(lines):
        raise StatementError(
            "No transactions were found in this Kaspi statement.", code="no_rows"
        )
    _check_summary(statement.rows, summary)
    _check_balance(statement.rows, balances)
    return statement


def _check_balance(rows, balances):
    """Opening balance plus every row must give the closing balance. This catches a
    missing or misread row even when the summary block can't be read (A12 T04)."""
    if len(balances) < 2:
        return
    opening = balances[min(balances)]
    closing = balances[max(balances)]
    found = opening + sum((row.amount for row in rows), Decimal("0"))
    if found != closing:
        raise TotalsMismatch(
            f"The statement's balance goes from {format_tenge(opening)} to "
            f"{format_tenge(closing)}, but the rows we read lead to {format_tenge(found)}. "
            "Some rows may be missing or cut off. Nothing was saved: download the full "
            "statement again from the Kaspi app and upload it."
        )


def _check_summary(rows, summary):
    """Compare the statement's own per-operation totals with the rows we read, so a
    cut or misread file never reaches the overview with a wrong total (A10-P02)."""
    sums = defaultdict(Decimal)
    for row in rows:
        sums[row.operation] += row.amount
    for operation, (label, expected) in summary.items():
        found = sums.get(operation, Decimal("0"))
        if abs(found) != abs(expected):
            raise TotalsMismatch(
                f"The statement says {label} total {format_tenge(abs(expected))}, but "
                f"the rows we read add up to {format_tenge(abs(found))}. Some rows may "
                "be missing or cut off. Nothing was saved: download the full statement "
                "again from the Kaspi app and upload it."
            )


def _says_no_operations(lines):
    return any(
        any(
            phrase in line.lower()
            for phrase in ("операций нет", "no transactions", "операциялар жоқ")
        )
        for line in lines
    )
