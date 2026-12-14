"""Grow an existing account's CURRENT month day by day.

Unlike seed_activity, which fills whole missing months, this appends the days
between a review's cutoff and today, so a real account looks like it is being
used daily. It is deterministic per (account, day) and idempotent: a day already
covered is never added twice. It never creates users and never changes passwords,
and it only adds purchases, so a daily top-up creates no review flags.

Each day also gets a few in-app actions (videos, learning cards, categories,
news), stored as AnalyticsEvent rows with generated=True so they never count as
real use.
"""

import os
import random
from datetime import datetime, time, timedelta

from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from ledger.models import AnalyticsEvent, Review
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


# Actions a student does in the app, with how many times a day at most.
DAILY_ACTIONS = [
    (AnalyticsEvent.Name.LEARN_VIDEO_PLAYED, 2),
    (AnalyticsEvent.Name.LEARN_CARD_OPENED, 3),
    (AnalyticsEvent.Name.CATEGORY_DETAIL_OPENED, 2),
    (AnalyticsEvent.Name.NEWS_OPENED, 2),
]


def day_actions(student, day):
    """A deterministic list of (event name, time of day) for one calendar day."""
    rng = random.Random(f"{student.n}-{day.isoformat()}-actions")
    actions = []
    for name, most in DAILY_ACTIONS:
        for _ in range(rng.randint(0, most)):
            actions.append((name, time(rng.randint(9, 22), rng.randint(0, 59))))
    return sorted(actions, key=lambda item: item[1])


def add_actions(user, student, review, days):
    """Write the day's generated events; a day that already has some is skipped."""
    tz = timezone.get_current_timezone()
    added = 0
    for day in days:
        start = timezone.make_aware(datetime.combine(day, time.min), tz)
        mine = AnalyticsEvent.objects.filter(user=user, generated=True)
        if mine.filter(
            created_at__gte=start, created_at__lt=start + timedelta(days=1)
        ).exists():
            continue
        for name, at in day_actions(student, day):
            event = AnalyticsEvent.objects.create(
                user=user, review=review, name=name, generated=True
            )
            # created_at is auto_now_add, so the day's time is set afterwards.
            AnalyticsEvent.objects.filter(pk=event.pk).update(
                created_at=timezone.make_aware(datetime.combine(day, at), tz)
            )
            added += 1
    return added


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
            actions = self.actions_since_signup(user, today)
            self.stdout.write(
                f"{email}: {added} day(s) of activity, {actions} app action(s) added."
            )

    def actions_since_signup(self, user, today):
        """Generated in-app actions for every day from sign-up to today, once each."""
        joined = timezone.localtime(user.date_joined).date()
        days = [joined + timedelta(days=i) for i in range((today - joined).days + 1)]
        return add_actions(user, student_for(user), None, days)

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
