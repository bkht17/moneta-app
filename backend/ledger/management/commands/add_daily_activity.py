"""Grow an existing account's CURRENT month day by day.

Unlike seed_activity, which fills whole missing months, this appends the days
between a review's cutoff and today, so a real account looks like it is being
used daily. It is deterministic per (account, day) and idempotent: a day already
covered is never added twice. It never creates users and never changes passwords,
and it only adds purchases, so a daily top-up creates no review flags.
"""

import os
import random
from datetime import timedelta

from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from ledger.models import Review
from ledger.parsers import parse_lines
from ledger.services import activity
from users.models import User

from .seed_activity import student_for
from .seed_mock_accounts import SPENDING, bulk_import, round_to

# Purchases only (description, typical amount, spread): no transfers, so a daily
# top-up never produces duplicate or own-transfer flags to resolve.
DAILY_SPENDING = [(desc, typical, spread) for desc, typical, spread, _count in SPENDING]


def day_rows(student, day):
    """A deterministic handful of purchases for one calendar day."""
    rng = random.Random(f"{student.n}-{day.isoformat()}-daily")
    count = rng.randint(1, 4)
    rows = []
    for desc, typical, spread in rng.sample(DAILY_SPENDING, count):
        value = typical * student.appetite * rng.uniform(1 - spread, 1 + spread)
        rows.append((day.day, -round_to(value), "Покупка", desc))
    return sorted(rows)


def emails_from(options, env_names):
    emails = list(options.get("emails") or [])
    for name in env_names:
        raw = os.environ.get(name, "")
        emails.extend(part.strip() for part in raw.split(",") if part.strip())
    seen, unique = set(), []
    for email in emails:
        key = email.lower()
        if key not in seen:
            seen.add(key)
            unique.append(email)
    return unique


class Command(BaseCommand):
    help = (
        "Append today's (and any missed days') invented activity to existing accounts."
    )

    def add_arguments(self, parser):
        parser.add_argument("--email", action="append", dest="emails", default=[])
        parser.add_argument(
            "--emails-env",
            action="append",
            dest="emails_envs",
            default=[],
            help="Environment variable(s) with a comma-separated list of emails.",
        )
        parser.add_argument(
            "--random",
            type=int,
            default=0,
            help="Instead of listing emails, pick this many at random from the pool.",
        )
        parser.add_argument(
            "--pool-env",
            default="SEED_ACTIVITY_EMAILS",
            help="Environment variable with the pool to pick --random accounts from.",
        )
        parser.add_argument(
            "--skip-if-empty",
            action="store_true",
            help="Do nothing instead of failing when no emails are given.",
        )

    def handle(self, *args, **options):
        today = timezone.localdate()
        emails = emails_from(options, options["emails_envs"])
        if options["random"]:
            pool = emails_from({"emails": []}, [options["pool_env"]])
            pool = [e for e in pool if e not in emails]
            emails += random.sample(pool, min(options["random"], len(pool)))

        if not emails:
            if options["skip_if_empty"]:
                self.stdout.write("No daily-activity emails given; nothing to do.")
                return
            self.stderr.write(
                "No emails given (use --email, --emails-env or --random)."
            )
            return

        for email in emails:
            user = User.objects.filter(email__iexact=email).first()
            if not user:
                self.stderr.write(f"{email}: no such account, skipped.")
                continue
            added = self.fill_to_today(user, today)
            self.stdout.write(f"{email}: {added} day(s) of activity added.")

    @transaction.atomic
    def fill_to_today(self, user, today):
        month = today.replace(day=1)
        review = Review.objects.filter(user=user, month=month).first()
        if not review:
            self.stderr.write(f"{user.email}: no current-month review, skipped.")
            return 0
        kaspi = user.accounts.filter(bank="kaspi").first()
        if not kaspi:
            self.stderr.write(f"{user.email}: no Kaspi account, skipped.")
            return 0

        start = (review.cutoff_date or today - timedelta(days=1)) + timedelta(days=1)
        if start > today:
            return 0
        days = [start + timedelta(days=i) for i in range((today - start).days + 1)]

        student = student_for(user)
        rows = []
        for day in days:
            rows.extend(day_rows(student, day))
        if rows:
            lines = student.kaspi_lines(month, today.day, sorted(rows))
            stamp = today.strftime("%Y_%m_%d")
            bulk_import(kaspi, parse_lines(lines), f"kaspi_daily_{stamp}.pdf", review)
        review.cutoff_date = today
        review.save(update_fields=["cutoff_date"])
        # Shown on the activity charts as demo activity, apart from real visits.
        activity.record_demo_days(user, days)
        return len(days)
