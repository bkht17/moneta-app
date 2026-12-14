"""DAU/MAU: who was active on which day, kept apart by source (app or demo).

A student counts as active on a day when they opened the app (GET /api/auth/me/, which
the frontend calls on every load) or uploaded a statement. Accounts that receive
generated purchases (DAILY_ACTIVITY_EMAILS, SEED_ACTIVITY_EMAILS) also get a demo row
for each day the generator filled. Superusers and @moneta.test accounts are left out
of every number.
"""

import os
from datetime import timedelta

from django.db.models import Q
from django.utils import timezone

from ledger.models import ActivityDay, AnalyticsEvent, StatementImport, Transaction
from users.models import User

DEMO_ENVS = ("DAILY_ACTIVITY_EMAILS", "SEED_ACTIVITY_EMAILS")
MAU_WINDOW = 30
CSV_COLUMNS = ("day", "dau_app", "dau_demo", "dau", "mau_app", "mau", "signups")
# Statement files written by seed_mock_accounts / seed_activity / add_daily_activity.
GENERATED_FILES = Q(file_name__startswith="kaspi_daily_") | Q(
    file_name__regex=r"^(kaspi_gold|halyk_card)_\d{4}_\d{2}\.pdf$"
)


def demo_emails():
    emails = set()
    for name in DEMO_ENVS:
        raw = os.environ.get(name, "")
        emails.update(part.strip().lower() for part in raw.split(",") if part.strip())
    return emails


def measured_users():
    return User.objects.exclude(is_superuser=True).exclude(
        email__iendswith="@moneta.test"
    )


def record(user, source=ActivityDay.Source.APP, day=None):
    """Mark the user active for the day. Cheap to call on every request."""
    if not user or not user.is_authenticated:
        return
    ActivityDay.objects.get_or_create(
        user=user, day=day or timezone.localdate(), source=source
    )


def record_demo_days(user, days):
    ActivityDay.objects.bulk_create(
        [ActivityDay(user=user, day=d, source=ActivityDay.Source.DEMO) for d in days],
        ignore_conflicts=True,
    )


def backfill():
    """Rebuild past days from what the database already holds. Safe to re-run.

    App days: the sign-up day, every day with an analytics event and every day a
    statement that the generators did not write was uploaded. Demo days: for demo
    accounts, each date of a generated purchase from the sign-up day on. Demo
    days from before sign-up (the generators' fake bank history) are removed."""
    tz = timezone.get_current_timezone()
    rows = set()
    demo = demo_emails()
    for user in measured_users().iterator():
        rows.add((user.pk, timezone.localtime(user.date_joined, tz).date(), "app"))
        for stamp in AnalyticsEvent.objects.filter(
            user=user, generated=False
        ).values_list("created_at", flat=True):
            rows.add((user.pk, timezone.localtime(stamp, tz).date(), "app"))
        uploads = StatementImport.objects.filter(account__user=user).exclude(
            GENERATED_FILES
        )
        for stamp in uploads.values_list("imported_at", flat=True):
            rows.add((user.pk, timezone.localtime(stamp, tz).date(), "app"))
        if user.email.lower() in demo:
            joined = timezone.localtime(user.date_joined, tz).date()
            today = timezone.localdate()
            ActivityDay.objects.filter(
                user=user, source=ActivityDay.Source.DEMO, day__lt=joined
            ).delete()
            dates = (
                Transaction.objects.filter(
                    account__user=user,
                    statement__in=StatementImport.objects.filter(GENERATED_FILES),
                    booked_on__gte=joined,
                    booked_on__lte=today,
                )
                .values_list("booked_on", flat=True)
                .distinct()
            )
            rows.update((user.pk, d, "demo") for d in dates)
    before = ActivityDay.objects.count()
    ActivityDay.objects.bulk_create(
        [ActivityDay(user_id=u, day=d, source=s) for u, d, s in rows],
        ignore_conflicts=True,
    )
    return ActivityDay.objects.count() - before


def series(days=60, end=None):
    """Per day: DAU by source, MAU (distinct users over the last 30 days) and
    sign-ups, for the last `days` days ending today."""
    end = end or timezone.localdate()
    start = end - timedelta(days=days - 1)
    users = measured_users()
    rows = ActivityDay.objects.filter(
        user__in=users, day__gte=start - timedelta(days=MAU_WINDOW - 1), day__lte=end
    ).values_list("day", "user_id", "source")

    by_day = {}
    for day, user_id, source in rows:
        by_day.setdefault(day, {"app": set(), "demo": set()})[source].add(user_id)

    joined = {}
    tz = timezone.get_current_timezone()
    for stamp in users.filter(
        date_joined__date__gte=start - timedelta(days=1)
    ).values_list("date_joined", flat=True):
        day = timezone.localtime(stamp, tz).date()
        joined[day] = joined.get(day, 0) + 1

    result = []
    for i in range(days):
        day = start + timedelta(days=i)
        today = by_day.get(day, {"app": set(), "demo": set()})
        window = [day - timedelta(days=k) for k in range(MAU_WINDOW)]
        mau_app, mau_all = set(), set()
        for d in window:
            got = by_day.get(d)
            if got:
                mau_app |= got["app"]
                mau_all |= got["app"] | got["demo"]
        dau_all = today["app"] | today["demo"]
        result.append(
            {
                "day": day.isoformat(),
                "dau_app": len(today["app"]),
                # Demo-only users: active that day only through generated purchases.
                "dau_demo": len(today["demo"] - today["app"]),
                "dau": len(dau_all),
                "mau_app": len(mau_app),
                "mau": len(mau_all),
                "signups": joined.get(day, 0),
            }
        )
    return result
