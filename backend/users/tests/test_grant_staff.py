from io import StringIO

import pytest
from django.core.management import call_command

from users.models import User

pytestmark = pytest.mark.django_db


def make(email):
    return User.objects.create_user(email=email, password="x-Long-pass-123")


def test_grants_listed_accounts_only(monkeypatch):
    demo = make("demo@moneta.test")
    other = make("other@example.com")
    monkeypatch.setenv("STAFF_EMAILS", " Demo@Moneta.test , missing@example.com")
    out = StringIO()
    call_command("grant_staff", stdout=out)

    demo.refresh_from_db()
    other.refresh_from_db()
    assert demo.is_staff and demo.is_superuser
    assert not other.is_staff and not other.is_superuser
    assert "missing@example.com: no such account." in out.getvalue()


def test_does_nothing_without_emails(monkeypatch):
    monkeypatch.delenv("STAFF_EMAILS", raising=False)
    out = StringIO()
    call_command("grant_staff", stdout=out)
    assert "nothing to do" in out.getvalue()
