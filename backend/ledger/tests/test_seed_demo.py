from io import StringIO

import pytest
from django.core.management import call_command

from ledger.management.commands.seed_demo import DEFAULT_PASSWORD, DEMO_EMAIL
from ledger.models import Review, Transaction
from users.models import User

pytestmark = pytest.mark.django_db


def seed(*args):
    out = StringIO()
    call_command("seed_demo", *args, stdout=out)
    return out.getvalue()


def test_creates_demo_user_with_draft_review():
    seed()
    user = User.objects.get(email=DEMO_EMAIL)
    assert user.check_password(DEFAULT_PASSWORD)
    review = Review.objects.get(user=user)
    assert review.accounts.count() == 2
    assert Transaction.objects.filter(account__user=user).exists()


def test_if_missing_keeps_an_existing_demo_account():
    seed()
    user = User.objects.get(email=DEMO_EMAIL)
    review = Review.objects.get(user=user)
    review.cash_kzt = 5000
    review.save(update_fields=["cash_kzt"])

    out = seed("--if-missing")

    assert "already exists" in out
    assert User.objects.get(email=DEMO_EMAIL).pk == user.pk
    assert Review.objects.get(pk=review.pk).cash_kzt == 5000


def test_if_missing_restores_the_password_of_an_old_demo_account():
    seed()
    user = User.objects.get(email=DEMO_EMAIL)
    user.set_password("some-older-password-1")
    user.save()

    out = seed("--if-missing")

    assert "password reset" in out
    user.refresh_from_db()
    assert user.check_password(DEFAULT_PASSWORD)
    assert Review.objects.filter(user=user).exists()


def test_without_flag_resets_the_demo_account():
    seed()
    first = User.objects.get(email=DEMO_EMAIL).pk
    seed()
    assert User.objects.get(email=DEMO_EMAIL).pk != first


def test_password_comes_from_environment(monkeypatch):
    monkeypatch.setenv("DEMO_PASSWORD", "env-demo-pass-77")
    seed()
    assert User.objects.get(email=DEMO_EMAIL).check_password("env-demo-pass-77")
