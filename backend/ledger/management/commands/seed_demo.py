import os
from datetime import date
from decimal import Decimal

from django.core.management.base import BaseCommand
from django.db import transaction

from ledger.models import BankAccount, Review
from ledger.parsers import parse_lines
from ledger.samples import halyk_lines, kaspi_lines
from ledger.services.ingest import import_statement
from users.models import User

DEMO_EMAIL = "demo@moneta.test"
DEFAULT_PASSWORD = "moneta-demo-2026"


class Command(BaseCommand):
    help = (
        "Create a demo student with the synthetic October statements imported and a "
        "draft review waiting for the cash amount. Replaces an existing demo user."
    )

    def add_arguments(self, parser):
        parser.add_argument(
            "--password",
            default=os.environ.get("DEMO_PASSWORD") or DEFAULT_PASSWORD,
            help="Defaults to the DEMO_PASSWORD environment variable, then "
            f"{DEFAULT_PASSWORD!r}.",
        )
        parser.add_argument(
            "--if-missing",
            action="store_true",
            help="Keep an existing demo user and its data, only resetting the "
            "password if it differs. Used on container start so a restart doesn't "
            "wipe what was done in the demo account.",
        )
        parser.add_argument(
            "--kaspi-last4",
            default="",
            help="Card ending for the demo Kaspi account, so a real statement for that "
            "card can be uploaded to it. Defaults to the sample statement's card.",
        )

    @transaction.atomic
    def handle(self, *args, **options):
        existing = User.objects.filter(email=DEMO_EMAIL).first()
        if options["if_missing"] and existing:
            # Keep the data, but make sure the documented password works: an account
            # left from an older seed or a changed password would otherwise lock it.
            if not existing.check_password(options["password"]):
                existing.set_password(options["password"])
                existing.is_active = True
                existing.save(update_fields=["password", "is_active"])
                self.stdout.write(
                    f"Demo user {DEMO_EMAIL} already exists; data kept, password reset."
                )
            else:
                self.stdout.write(
                    f"Demo user {DEMO_EMAIL} already exists; left unchanged."
                )
            return
        User.objects.filter(email=DEMO_EMAIL).delete()
        user = User.objects.create_user(
            DEMO_EMAIL, options["password"], full_name="Demo Student"
        )
        kaspi = BankAccount.objects.create(user=user, bank="kaspi", label="Kaspi Gold")
        halyk = BankAccount.objects.create(user=user, bank="halyk", label="Halyk card")
        review = Review.objects.create(
            user=user, month=date(2026, 10, 1), budget_kzt=Decimal("100000")
        )
        review.accounts.set([kaspi, halyk])
        import_statement(
            kaspi, parse_lines(kaspi_lines()), "kaspi_gold_sample.pdf", review
        )
        import_statement(
            halyk, parse_lines(halyk_lines()), "halyk_card_sample.pdf", review
        )
        if options["kaspi_last4"]:
            kaspi.last4 = options["kaspi_last4"]
            kaspi.save(update_fields=["last4"])
        self.stdout.write(
            self.style.SUCCESS(f"Demo user {DEMO_EMAIL} ready (review {review.id}).")
        )
