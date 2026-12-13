"""A13: sign-ups by source, activation, import success and reservations."""

from datetime import timedelta
from io import StringIO

import pytest
from django.core.management import call_command
from django.utils import timezone

from ledger.models import AnalyticsEvent, PassReservation
from users.models import User

pytestmark = pytest.mark.django_db


def make(email, source="", activated=False, reserved=False, imports=0, rejects=0):
    user = User.objects.create_user(email, "a-long-test-pass-42", signup_source=source)
    if activated:
        AnalyticsEvent.objects.create(user=user, name="review_completed")
    for _ in range(imports):
        AnalyticsEvent.objects.create(user=user, name="statement_imported")
    for _ in range(rejects):
        AnalyticsEvent.objects.create(
            user=user, name="statement_rejected", properties={"code": "not_pdf"}
        )
    if reserved:
        PassReservation.objects.create(user=user)
    return user


def report(*args):
    out = StringIO()
    call_command("launch_report", *args, stdout=out)
    return out.getvalue()


def test_counts_leave_out_test_staff_and_listed_accounts(monkeypatch):
    make("a@example.test", "kbtu-chat", activated=True, reserved=True, imports=2)
    make("b@example.test", "kbtu-chat", rejects=1)
    make("c@example.test", activated=True, imports=1)
    make("team@example.test", "kbtu-chat", activated=True, reserved=True)
    make("student01@moneta.test", activated=True)
    User.objects.create_user("admin@example.test", "x", is_staff=True)
    monkeypatch.setenv("TEAM_EMAILS", "TEAM@example.test")

    text = report("--exclude-env", "TEAM_EMAILS")

    assert "Sign-ups: 3 (left out: test, staff, 1 listed)" in text
    assert "kbtu-chat: 2" in text
    assert "(no tag): 1" in text
    assert "KR1.1 7-day activation: 2 of 3 (67%)" in text
    assert "KR1.2 imports without error: 3 of 4 (75%)" in text
    assert "rejected, not_pdf: 1" in text
    assert "KR2.1 Pass reservations: 1 of 2 activated (50%); 1 in all" in text


def test_a_first_review_after_seven_days_is_not_activation():
    user = make("late@example.test")
    event = AnalyticsEvent.objects.create(user=user, name="review_completed")
    AnalyticsEvent.objects.filter(pk=event.pk).update(
        created_at=timezone.now() + timedelta(days=8)
    )
    assert "KR1.1 7-day activation: 0 of 1 (0%)" in report()
