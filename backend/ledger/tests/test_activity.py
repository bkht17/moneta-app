"""DAU/MAU: visits and generated demo activity are recorded apart and counted right."""

from datetime import date, datetime, timedelta
from io import StringIO
from unittest import mock
from zoneinfo import ZoneInfo

import pytest
from django.core.management import call_command
from rest_framework.test import APIClient

from ledger.models import ActivityDay, AnalyticsEvent
from ledger.services import activity
from users.models import User

pytestmark = pytest.mark.django_db
ALMATY = ZoneInfo("Asia/Almaty")
TODAY = date(2026, 12, 12)


def at(day):
    return mock.patch("django.utils.timezone.localdate", return_value=day)


def run(command, *args, today=TODAY):
    out = StringIO()
    with at(today):
        call_command(command, *args, stdout=out, stderr=out)
    return out.getvalue()


def active(user, day, source="app"):
    ActivityDay.objects.create(user=user, day=day, source=source)


def make(email, **extra):
    return User.objects.create_user(email, "a-long-test-pass-42", **extra)


def test_opening_the_app_counts_once_a_day(client, user):
    with at(TODAY):
        client.get("/api/auth/me/")
        client.get("/api/auth/me/")
    assert list(ActivityDay.objects.values_list("day", "source")) == [(TODAY, "app")]


def test_me_tells_the_frontend_who_is_staff(client, user):
    assert client.get("/api/auth/me/").json()["is_staff"] is False


def test_the_daily_generator_marks_its_days_as_demo():
    user = make("rolan@example.com", full_name="Rolan")
    run("seed_activity", "--email", user.email, today=date(2026, 12, 10))

    run("add_daily_activity", "--email", user.email, today=date(2026, 12, 12))

    days = set(
        ActivityDay.objects.filter(user=user, source="demo").values_list(
            "day", flat=True
        )
    )
    # seed_activity stops the month at yesterday, so the generator fills 10-12 Dec.
    assert days == {date(2026, 12, 10), date(2026, 12, 11), date(2026, 12, 12)}
    assert not ActivityDay.objects.filter(user=user, source="app").exists()


def test_dau_keeps_app_visits_and_demo_only_users_apart():
    a, b, c = make("a@example.com"), make("b@example.com"), make("c@example.com")
    active(a, TODAY)
    active(b, TODAY, "demo")
    active(c, TODAY)
    active(c, TODAY, "demo")
    active(a, TODAY - timedelta(days=20))
    active(make("d@example.com"), TODAY - timedelta(days=29))
    active(make("e@example.com"), TODAY - timedelta(days=30))  # outside the window
    active(make("demo@moneta.test"), TODAY)  # test account: not counted
    active(make("root@example.com", is_superuser=True), TODAY)

    with at(TODAY):
        last = activity.series(7)[-1]

    assert last["day"] == "2026-12-12"
    assert (last["dau_app"], last["dau_demo"], last["dau"]) == (2, 1, 3)
    assert (last["mau_app"], last["mau"]) == (3, 4)


def test_backfill_rebuilds_visits_and_demo_days_once(monkeypatch):
    joined = datetime(2026, 12, 5, 10, tzinfo=ALMATY)
    real = make("real@example.com")
    User.objects.filter(pk=real.pk).update(date_joined=joined)
    event = AnalyticsEvent.objects.create(user=real, name="news_opened")
    AnalyticsEvent.objects.filter(pk=event.pk).update(
        created_at=datetime(2026, 12, 8, 21, tzinfo=ALMATY)
    )

    team = make("team@example.com", full_name="Team")
    User.objects.filter(pk=team.pk).update(date_joined=joined)
    run("seed_activity", "--email", team.email, today=date(2026, 12, 10))
    monkeypatch.setenv("DAILY_ACTIVITY_EMAILS", "Team@example.com")

    with at(date(2026, 12, 10)):
        assert activity.backfill() > 0
        assert activity.backfill() == 0

    real_days = set(ActivityDay.objects.filter(user=real).values_list("day", "source"))
    assert real_days == {(date(2026, 12, 5), "app"), (date(2026, 12, 8), "app")}
    demo_days = ActivityDay.objects.filter(user=team, source="demo").values_list(
        "day", flat=True
    )
    assert demo_days and min(demo_days) >= date(2026, 12, 5)
    assert max(demo_days) <= date(2026, 12, 10)


def test_stats_are_for_staff_only(client):
    assert client.get("/api/stats/activity/").status_code == 403

    staff = APIClient()
    staff.force_authenticate(make("team-lead@example.com", is_staff=True))
    body = staff.get("/api/stats/activity/?days=14").json()
    assert len(body["days"]) == 14
    assert set(body["today"]) == {
        "day",
        "dau_app",
        "dau_demo",
        "dau",
        "mau_app",
        "mau",
        "signups",
    }


def test_report_writes_csv(tmp_path):
    active(make("a@example.com"), TODAY)
    path = tmp_path / "activity.csv"
    run("activity_report", "--days", "3", "--csv", str(path))
    lines = path.read_text().splitlines()
    assert lines[0] == "day,dau_app,dau_demo,dau,mau_app,mau,signups"
    assert lines[-1].startswith("2026-12-12,1,0,1,1,1,")
