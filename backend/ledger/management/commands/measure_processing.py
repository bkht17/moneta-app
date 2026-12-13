"""A7 NFR2: time intake and calculation for two supported statements.

Target: two supported bank PDFs with at most 50 bank rows in total reach a result, or a
specific question for the student, within 60 seconds in at least 19 of 20 trials.
The PDFs are samples/kaspi_gold_sample.pdf and samples/halyk_card_sample.pdf when
they exist (make_sample_statements writes them); otherwise the same two statements are
built in a temporary folder. Each trial reads both PDFs from bytes, saves them for a
throwaway student, submits the review with cash 0 and builds the overview, exactly as
the API does. Every trial runs in a transaction that is rolled back, so nothing is left
in the database.
"""

import platform
import statistics
import time
from datetime import date
from decimal import Decimal
from io import BytesIO
from pathlib import Path
from tempfile import TemporaryDirectory

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from ledger.models import BankAccount, Review
from ledger.parsers import parse_pdf
from ledger.samples import find_font, halyk_lines, kaspi_lines, write_pdf
from ledger.services import intake
from ledger.services.ingest import import_statement
from ledger.services.overview import build_overview
from users.models import User

TARGET_SECONDS = 60
REQUIRED_SHARE = 19 / 20
MAX_ROWS = 50
SAMPLES = Path(settings.BASE_DIR) / "samples"
FILES = (
    ("kaspi", "kaspi_gold_sample.pdf", kaspi_lines),
    ("halyk", "halyk_card_sample.pdf", halyk_lines),
)


def load_pdfs():
    """The two sample statements as bytes, built on the fly if samples/ is empty."""
    if all((SAMPLES / name).exists() for _, name, _ in FILES):
        return [(bank, (SAMPLES / name).read_bytes()) for bank, name, _ in FILES]
    if not find_font():
        raise CommandError(
            "No sample PDFs in samples/ and no Cyrillic font to build them. "
            "Run make_sample_statements --font /path/to/font.ttf first."
        )
    with TemporaryDirectory() as folder:
        pdfs = []
        for bank, name, lines in FILES:
            path = Path(folder) / name
            write_pdf(lines(), path)
            pdfs.append((bank, path.read_bytes()))
        return pdfs


class Rollback(Exception):
    """Raised at the end of every trial to undo it."""


def run_trial(pdfs):
    """One timed trial. Returns (seconds, rows, status)."""
    started = time.perf_counter()
    try:
        with transaction.atomic():
            user = User.objects.create_user(
                "nfr2-trial@moneta.test", "nfr2-trial-password"
            )
            review = Review.objects.create(
                user=user, month=date(2026, 10, 1), budget_kzt=Decimal("100000")
            )
            rows = 0
            for bank, data in pdfs:
                account = BankAccount.objects.create(user=user, bank=bank, label=bank)
                review.accounts.add(account)
                statement = import_statement(
                    account, parse_pdf(BytesIO(data)), f"{bank}.pdf", review
                )
                rows += statement.row_count
            errors = intake.submit(review, cash="0")
            if errors:
                raise CommandError(f"Sample statements did not pass intake: {errors}")
            review.refresh_from_db()
            if review.status == Review.Status.COMPLETE:
                build_overview(review)
            outcome = (time.perf_counter() - started, rows, review.status)
            raise Rollback
    except Rollback:
        return outcome


class Command(BaseCommand):
    help = "NFR2: time two-statement intake and calculation over repeated trials."

    def add_arguments(self, parser):
        parser.add_argument("--trials", type=int, default=20)

    def handle(self, *args, **options):
        trials = options["trials"]
        if trials < 1:
            raise CommandError("--trials must be at least 1.")
        pdfs = load_pdfs()

        results = [run_trial(pdfs) for _ in range(trials)]
        seconds = [r[0] for r in results]
        rows = results[0][1]
        within = sum(1 for s in seconds if s <= TARGET_SECONDS)
        needed = -(-trials * REQUIRED_SHARE // 1)  # ceil
        met = within >= needed and rows <= MAX_ROWS

        self.stdout.write(
            f"Device: {platform.platform()} · {platform.machine()} · "
            f"Python {platform.python_version()}"
        )
        self.stdout.write(
            "Files: " + ", ".join(name for _, name, _ in FILES) + f" ({rows} bank rows)"
        )
        self.stdout.write(f"Outcome of each trial: {results[0][2]}")
        self.stdout.write(
            f"Trials: {trials} · within {TARGET_SECONDS} s: {within} · "
            f"median {statistics.median(seconds):.2f} s · max {max(seconds):.2f} s"
        )
        message = (
            f"NFR2 {'met' if met else 'not met'}: {within} of {trials} trials within "
            f"{TARGET_SECONDS} s (needs {int(needed)})."
        )
        self.stdout.write(
            self.style.SUCCESS(message) if met else self.style.ERROR(message)
        )
