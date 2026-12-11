from datetime import date
from unittest import mock

import pytest
from django.core.management import call_command
from rest_framework.test import APIClient

from users.models import User

pytestmark = pytest.mark.django_db

URL = "/api/cron/daily-activity/"


def seed_account(email="rolan@example.com"):
    User.objects.create_user(email, "her-own-pw", full_name="Rolan")
    with mock.patch("django.utils.timezone.localdate", return_value=date(2026, 12, 10)):
        call_command("seed_activity", "--email", email)
    return email


def test_requires_the_cron_secret(monkeypatch):
    monkeypatch.setenv("CRON_SECRET", "s3cret-value-abcdef")
    client = APIClient()

    assert client.post(URL).status_code == 401
    assert client.post(URL, HTTP_AUTHORIZATION="Bearer wrong").status_code == 401


def test_runs_daily_activity_with_the_secret(monkeypatch):
    email = seed_account()
    monkeypatch.setenv("CRON_SECRET", "s3cret-value-abcdef")
    monkeypatch.setenv("DAILY_ACTIVITY_EMAILS", email)

    with mock.patch("django.utils.timezone.localdate", return_value=date(2026, 12, 11)):
        res = APIClient().post(URL, HTTP_AUTHORIZATION="Bearer s3cret-value-abcdef")

    assert res.status_code == 200
    body = res.json()
    assert body["ran"] == "add_daily_activity"
    assert any("day(s) of activity added" in line for line in body["output"])


def test_missing_secret_env_is_unauthorized(monkeypatch):
    monkeypatch.delenv("CRON_SECRET", raising=False)
    assert (
        APIClient().post(URL, HTTP_AUTHORIZATION="Bearer anything").status_code == 401
    )
