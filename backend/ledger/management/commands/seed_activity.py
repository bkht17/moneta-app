"""Fill existing real accounts (by email) with realistic, invented activity.

Used to make a few genuine sign-ups (teammates) look active for a demo. Unlike
seed_mock_accounts it never creates users and never touches passwords: it only adds
statements and finished reviews to accounts that already exist. Each email gets its
own data, seeded from the email, so two accounts never look the same, and a month the
account already has is skipped, so re-running is safe.
"""

import hashlib
import os

from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone

from users.models import User

from .seed_mock_accounts import Student, seed_user


def student_for(user):
    """A spending profile unique to this account, derived from its email."""
    digest = hashlib.sha256(user.email.lower().encode()).hexdigest()
    student = Student(int(digest, 16) % 9_000_000 + 1)
    student.name = user.full_name or user.email.split("@")[0]
    # Give demo accounts both cards so the own-transfer question has something to show.
    student.has_halyk = True
    return student


class Command(BaseCommand):
    help = (
        "Give existing accounts (by email) the same months of statements and reviews "
        "as the mock accounts, without creating users or changing passwords. Each "
        "email gets different data."
    )

    def add_arguments(self, parser):
        parser.add_argument(
            "--email",
            action="append",
            default=[],
            dest="emails",
            help="Email of an existing account to fill. Repeatable.",
        )
        parser.add_argument(
            "--emails-env",
            help="Name of an environment variable holding comma-separated emails, "
            "read in addition to any --email.",
        )
        parser.add_argument(
            "--draft-current",
            action="store_true",
            help="Leave the current month as a draft instead of a finished review.",
        )
        parser.add_argument(
            "--skip-if-empty",
            action="store_true",
            help="Do nothing instead of failing when no emails are given, so a build "
            "without the env variable still succeeds.",
        )

    def handle(self, *args, **options):
        emails = list(options["emails"])
        if options["emails_env"]:
            raw = os.environ.get(options["emails_env"], "")
            emails += [item.strip() for item in raw.split(",") if item.strip()]
        emails = list(dict.fromkeys(emails))  # de-duplicate, keep order

        if not emails:
            if options["skip_if_empty"]:
                self.stdout.write("No emails given; nothing to do.")
                return
            raise CommandError("Pass --email or --emails-env.")

        today = timezone.localdate()
        for email in emails:
            user = User.objects.filter(email__iexact=email).first()
            if not user:
                self.stderr.write(f"{email}: no such account, skipped.")
                continue
            added = self.seed(user, today, options["draft_current"])
            self.stdout.write(
                self.style.SUCCESS(f"{email}: {added} month(s) of activity added.")
            )

    @transaction.atomic
    def seed(self, user, today, draft_current):
        return seed_user(
            user,
            student_for(user),
            today,
            draft_current=draft_current,
            skip_existing_months=True,
        )
