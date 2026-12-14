"""A13 launch measures from stored data: sign-ups by source, KR1.1, KR1.2 and KR2.1.

Test accounts (@moneta.test) and staff are always left out. Leave out more accounts,
such as the team's own or accounts that received generated demo activity, with
--exclude a@x,b@y or --exclude-env VAR (a comma-separated list in an env variable).
"""

import os
from collections import Counter
from datetime import timedelta

from django.core.management.base import BaseCommand

from ledger.models import AnalyticsEvent, PassReservation
from users.models import User

TEST_DOMAIN = "@moneta.test"
ACTIVATION_DAYS = 7


def _emails(raw):
    return {e.strip().lower() for e in (raw or "").split(",") if e.strip()}


def measured_users(exclude=()):
    users = User.objects.filter(is_staff=False).exclude(email__endswith=TEST_DOMAIN)
    if exclude:
        users = users.exclude(email__in=exclude)
    return users


def launch_numbers(users):
    users = list(users)
    ids = [u.id for u in users]
    Name = AnalyticsEvent.Name
    events = AnalyticsEvent.objects.filter(user_id__in=ids, generated=False)

    first_review = {}
    for user_id, created_at in events.filter(name=Name.REVIEW_COMPLETED).values_list(
        "user_id", "created_at"
    ):
        first_review.setdefault(user_id, created_at)
    activated_ids = {
        u.id
        for u in users
        if u.id in first_review
        and first_review[u.id] - u.date_joined <= timedelta(days=ACTIVATION_DAYS)
    }

    imported = events.filter(name=Name.STATEMENT_IMPORTED).count()
    rejected = events.filter(name=Name.STATEMENT_REJECTED)
    reasons = Counter(rejected.values_list("properties__code", flat=True))
    reserved = set(
        PassReservation.objects.filter(user_id__in=ids).values_list(
            "user_id", flat=True
        )
    )

    return {
        "signups": len(users),
        "by_source": Counter(u.signup_source or "(no tag)" for u in users),
        "activated": len(activated_ids),
        "imports": imported,
        "rejected": rejected.count(),
        "reasons": reasons,
        "reservations": len(reserved),
        "reserved_activated": len(reserved & activated_ids),
    }


def pct(part, whole):
    return f"{part / whole:.0%}" if whole else "n/a"


class Command(BaseCommand):
    help = "A13 launch measures: sign-ups by source, activation, imports, reservations."

    def add_arguments(self, parser):
        parser.add_argument("--exclude", default="", help="Comma-separated emails")
        parser.add_argument(
            "--exclude-env", default="", help="Env variable holding emails to leave out"
        )

    def handle(self, *args, **options):
        exclude = _emails(options["exclude"])
        if options["exclude_env"]:
            exclude |= _emails(os.getenv(options["exclude_env"], ""))
        n = launch_numbers(measured_users(exclude))
        out = self.stdout.write

        out(f"Sign-ups: {n['signups']} (left out: test, staff, {len(exclude)} listed)")
        for source, count in n["by_source"].most_common():
            out(f"  {source}: {count}")
        out(
            f"KR1.1 7-day activation: {n['activated']} of {n['signups']} "
            f"({pct(n['activated'], n['signups'])})"
        )
        attempts = n["imports"] + n["rejected"]
        out(
            f"KR1.2 imports without error: {n['imports']} of {attempts} "
            f"({pct(n['imports'], attempts)})"
        )
        for code, count in n["reasons"].most_common():
            out(f"  rejected, {code}: {count}")
        out(
            f"KR2.1 Pass reservations: {n['reserved_activated']} of {n['activated']} "
            f"activated ({pct(n['reserved_activated'], n['activated'])}); "
            f"{n['reservations']} in all"
        )
