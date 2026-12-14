"""DAU/MAU: visits and generated demo activity are recorded apart and counted right."""

from csv import DictReader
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

    # A demo day left over from before sign-up is removed.
    ActivityDay.objects.create(user=team, day=date(2026, 9, 1), source="demo")

    with at(date(2026, 12, 10)):
        assert activity.backfill() > 0
        assert activity.backfill() == 0

    real_days = set(ActivityDay.objects.filter(user=real).values_list("day", "source"))
    assert real_days == {(date(2026, 12, 5), "app"), (date(2026, 12, 8), "app")}
    demo_days = ActivityDay.objects.filter(user=team, source="demo").values_list(
        "day", flat=True
    )
    # Generated bank history from before sign-up is not activity.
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


CSV_URL = "/api/stats/activity.csv"
CSV_TOKEN = "test-activity-token"
CSV_HEADER = (
    "day,dau_app,dau_demo,dau,mau_app,mau,signups,"
    "video_plays,learning_card_opens,statement_uploads_succeeded,"
    "statement_uploads_rejected,reviews_completed,category_detail_opens,news_opens,"
    "demo_video_plays,demo_learning_card_opens,demo_statement_uploads_succeeded,"
    "demo_statement_uploads_rejected,demo_reviews_completed,"
    "demo_category_detail_opens,demo_news_opens"
)


def test_activity_csv_disabled_without_env(monkeypatch):
    monkeypatch.delenv("ACTIVITY_CSV_TOKEN", raising=False)
    response = APIClient().get(CSV_URL, {"token": CSV_TOKEN})
    assert response.status_code == 404


@pytest.mark.parametrize("query", [{}, {"token": "wrong"}, {"token": "неверный"}])
def test_activity_csv_requires_matching_token(monkeypatch, query):
    monkeypatch.setenv("ACTIVITY_CSV_TOKEN", CSV_TOKEN)
    response = APIClient().get(CSV_URL, query)
    assert response.status_code == 403
    assert response["Cache-Control"] == "no-store"


def test_activity_csv_exports_aggregate_history(monkeypatch):
    monkeypatch.setenv("ACTIVITY_CSV_TOKEN", CSV_TOKEN)
    app = make("app-person@example.com")
    demo = make("demo-person@example.com")
    active(app, TODAY - timedelta(days=2))
    active(app, TODAY)
    active(app, TODAY, "demo")
    active(demo, TODAY, "demo")

    with at(TODAY):
        response = APIClient().get(CSV_URL, {"token": CSV_TOKEN})

    assert response.status_code == 200
    assert response["Content-Type"] == "text/csv; charset=utf-8"
    assert response["Cache-Control"] == "private, max-age=3600"
    body = response.content.decode("utf-8")
    assert "@" not in body
    assert [",".join(line.split(",")[:6]) for line in body.splitlines()[1:]] == [
        "2026-12-10,1,0,1,1,1",
        "2026-12-11,0,0,0,1,1",
        "2026-12-12,1,1,2,1,2",
    ]
    assert body.splitlines()[0] == CSV_HEADER


@pytest.mark.parametrize(
    "days, count", [(None, 730), ("900", 730), ("2", 2), ("0", 1), ("invalid", 730)]
)
def test_activity_csv_limits_days(monkeypatch, days, count):
    monkeypatch.setenv("ACTIVITY_CSV_TOKEN", CSV_TOKEN)
    active(make("old@example.com"), TODAY - timedelta(days=900))
    query = {"token": CSV_TOKEN}
    if days is not None:
        query["days"] = days

    with at(TODAY):
        response = APIClient().get(CSV_URL, query)

    assert response.status_code == 200
    rows = response.content.decode().splitlines()[1:]
    assert len(rows) == count
    assert rows[0].split(",")[0] == (TODAY - timedelta(days=count - 1)).isoformat()
    assert rows[-1].split(",")[0] == TODAY.isoformat()


def test_activity_csv_empty_history_is_read_only(monkeypatch):
    monkeypatch.setenv("ACTIVITY_CSV_TOKEN", CSV_TOKEN)
    client = APIClient()
    assert (
        client.get(CSV_URL, {"token": CSV_TOKEN}).content.decode().strip() == CSV_HEADER
    )
    assert client.post(f"{CSV_URL}?token={CSV_TOKEN}").status_code == 405


def test_activity_csv_counts_events_by_almaty_day(monkeypatch):
    monkeypatch.setenv("ACTIVITY_CSV_TOKEN", CSV_TOKEN)
    person = make("student@example.com")
    test_user = make("fixture@moneta.test")
    cases = [
        (person, "learn_video_played", "2026-12-10T19:00:00+00:00"),
        (person, "learn_video_played", "2026-12-10T19:05:00+00:00"),
        (person, "statement_imported", "2026-12-11T18:59:59+00:00"),
        (person, "statement_rejected", "2026-12-11T19:00:00+00:00"),
        (test_user, "learn_video_played", "2026-12-11T19:00:00+00:00"),
        (person, "learn_video_played", "2026-12-12T19:00:00+00:00"),
    ]
    for user, name, stamp in cases:
        event = AnalyticsEvent.objects.create(
            user=user, name=name, properties={"private": "never export@example.com"}
        )
        AnalyticsEvent.objects.filter(pk=event.pk).update(
            created_at=datetime.fromisoformat(stamp)
        )

    with at(TODAY):
        response = APIClient().get(CSV_URL, {"token": CSV_TOKEN})

    assert response.status_code == 200
    body = response.content.decode("utf-8")
    assert "@" not in body
    rows = list(DictReader(StringIO(body)))
    assert [row["day"] for row in rows] == ["2026-12-11", "2026-12-12"]
    assert [row["video_plays"] for row in rows] == ["2", "0"]
    assert [row["statement_uploads_succeeded"] for row in rows] == ["1", "0"]
    assert [row["statement_uploads_rejected"] for row in rows] == ["0", "1"]


def test_generated_events_are_kept_apart_from_real_use(monkeypatch):
    monkeypatch.setenv("ACTIVITY_CSV_TOKEN", CSV_TOKEN)
    person = make("demo-person@example.com")
    for generated in (False, True, True):
        event = AnalyticsEvent.objects.create(
            user=person, name="learn_video_played", generated=generated
        )
        AnalyticsEvent.objects.filter(pk=event.pk).update(
            created_at=datetime(2026, 12, 12, 12, tzinfo=ALMATY)
        )
    generated_only = make("generated-only@example.com")
    event = AnalyticsEvent.objects.create(
        user=generated_only, name="news_opened", generated=True
    )
    AnalyticsEvent.objects.filter(pk=event.pk).update(
        created_at=datetime(2026, 12, 11, 12, tzinfo=ALMATY)
    )

    with at(TODAY):
        activity.backfill()
        response = APIClient().get(CSV_URL, {"token": CSV_TOKEN})

    app_days = set(
        ActivityDay.objects.filter(user=generated_only, source="app").values_list(
            "day", flat=True
        )
    )
    assert date(2026, 12, 11) not in app_days
    rows = {row["day"]: row for row in DictReader(StringIO(response.content.decode()))}
    assert rows["2026-12-12"]["video_plays"] == "1"
    assert rows["2026-12-12"]["demo_video_plays"] == "2"
    assert rows["2026-12-11"]["demo_news_opens"] == "1"
    assert rows["2026-12-11"]["news_opens"] == "0"
