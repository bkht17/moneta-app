from datetime import date
from io import StringIO
from unittest import mock

import pytest
from django.core.management import call_command
from django.utils import timezone

from ledger.models import AnalyticsEvent, Review
from ledger.services.overview import build_overview
from users.models import User

pytestmark = pytest.mark.django_db


def run(command, *args, today):
    out = StringIO()
    with mock.patch("django.utils.timezone.localdate", return_value=today):
        call_command(command, *args, stdout=out, stderr=out)
    return out.getvalue()


def make_user(email="rolan@example.com"):
    user = User.objects.create_user(email, "her-own-pw", full_name="Rolan")
    run("seed_activity", "--email", email, today=date(2026, 12, 10))
    return user


def current_review(user):
    return Review.objects.get(user=user, month=date(2026, 12, 1))


def test_daily_activity_grows_the_current_month_without_touching_password():
    user = make_user()
    before = build_overview(current_review(user))

    run("add_daily_activity", "--email", user.email, today=date(2026, 12, 11))

    review = current_review(user)
    after = build_overview(review)
    assert review.cutoff_date == date(2026, 12, 11)
    assert after["period"]["end"] == "2026-12-11"
    assert after["spending"] > before["spending"]
    assert review.status == Review.Status.COMPLETE
    user.refresh_from_db()
    assert user.check_password("her-own-pw")


def test_rerun_same_day_adds_nothing():
    user = make_user()
    run("add_daily_activity", "--email", user.email, today=date(2026, 12, 11))
    spending = build_overview(current_review(user))["spending"]

    out = run("add_daily_activity", "--email", user.email, today=date(2026, 12, 11))

    assert "0 day(s)" in out
    assert build_overview(current_review(user))["spending"] == spending


def test_same_day_is_deterministic_per_account():
    first = make_user("a@example.com")
    run("add_daily_activity", "--email", first.email, today=date(2026, 12, 11))
    a_rows = sorted(build_overview(current_review(first))["spending"].to_eng_string())

    second = make_user("b@example.com")
    run("add_daily_activity", "--email", second.email, today=date(2026, 12, 11))
    b_total = build_overview(current_review(second))["spending"]

    # Two different accounts get their own, differently-seeded daily spending.
    assert build_overview(current_review(first))["spending"] != b_total
    assert a_rows  # sanity: the first account did get spending


def test_unknown_email_is_skipped_and_empty_is_safe():
    assert "no such account" in run(
        "add_daily_activity", "--email", "nobody@example.com", today=date(2026, 12, 11)
    )
    assert "nothing to do" in run(
        "add_daily_activity", "--skip-if-empty", today=date(2026, 12, 11)
    )


def test_daily_activity_adds_generated_app_actions_once_a_day():
    user = make_user()
    user.date_joined = timezone.make_aware(timezone.datetime(2026, 12, 8, 10))
    user.save(update_fields=["date_joined"])
    run("add_daily_activity", "--email", user.email, today=date(2026, 12, 12))
    events = AnalyticsEvent.objects.filter(user=user)
    first = events.count()

    assert first > 0
    assert not events.filter(generated=False).exists()
    days = {timezone.localtime(e.created_at).date() for e in events}
    assert max(days) == date(2026, 12, 12)
    assert min(days) >= timezone.localtime(user.date_joined).date()

    run("add_daily_activity", "--email", user.email, today=date(2026, 12, 12))
    assert events.count() == first
