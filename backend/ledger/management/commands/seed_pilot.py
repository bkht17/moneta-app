"""A11-T08: fresh test accounts for the five-student pilot (plus a backup).

Each participant starts from an empty account, because adding an account, uploading
the provided sample statement and entering cash is part of the core task being
observed. Passwords are printed once and not stored anywhere else.
"""

import secrets

from django.core.management.base import BaseCommand
from django.db import transaction

from users.models import User

PILOT_DOMAIN = "pilot.moneta.test"


def pilot_email(n):
    return f"p{n:02d}@{PILOT_DOMAIN}"


def pilot_users():
    return User.objects.filter(email__endswith=f"@{PILOT_DOMAIN}").order_by("email")


class Command(BaseCommand):
    help = "Create empty pilot test accounts p01..pNN@pilot.moneta.test."

    def add_arguments(self, parser):
        parser.add_argument(
            "--count",
            type=int,
            default=6,
            help="Accounts to create (default 6: 5 + 1 backup).",
        )
        parser.add_argument(
            "--password",
            default="",
            help="Use one password for every account instead of a random one each.",
        )
        parser.add_argument(
            "--reset",
            action="store_true",
            help="Delete existing pilot accounts and all their data first.",
        )

    @transaction.atomic
    def handle(self, *args, **options):
        if options["reset"]:
            deleted = pilot_users().count()
            pilot_users().delete()
            self.stdout.write(f"Removed {deleted} pilot account(s) and their data.")

        rows = []
        for n in range(1, options["count"] + 1):
            email = pilot_email(n)
            if User.objects.filter(email=email).exists():
                rows.append((email, "(exists, unchanged)"))
                continue
            password = options["password"] or secrets.token_urlsafe(9)
            User.objects.create_user(email, password, full_name=f"Pilot {n:02d}")
            rows.append((email, password))

        width = max(len(email) for email, _ in rows)
        for email, password in rows:
            self.stdout.write(f"{email.ljust(width)}  {password}")
        self.stdout.write(
            self.style.SUCCESS(
                f"{len(rows)} pilot account(s) ready. Hand each participant one login; "
                "the passwords are not shown again."
            )
        )
