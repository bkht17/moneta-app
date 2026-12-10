from datetime import date
from io import StringIO
from unittest import mock

import pytest
from django.core.management import call_command
from django.core.management.base import CommandError

from ledger.management.commands.seed_activity import student_for
from ledger.models import Review, Transaction
from users.models import User

pytestmark = pytest.mark.django_db

TODAY = date(2026, 12, 10)


def run(*args):
    out, err = StringIO(), StringIO()
    with mock.patch("django.utils.timezone.localdate", return_value=TODAY):
        call_command("seed_activity", *args, stdout=out, stderr=err)
    return out.getvalue() + err.getvalue()


def make_user(email="aiym@example.com", password="real-password-1"):
    return User.objects.create_user(email, password, full_name="Aiym")


def test_fills_an_existing_account_without_touching_the_password():
    user = make_user()

    run("--email", user.email)

    user.refresh_from_db()
    assert user.check_password("real-password-1")
    reviews = Review.objects.filter(user=user)
    assert reviews.count() == 4
    assert reviews.filter(status=Review.Status.COMPLETE).count() == 4
    assert user.accounts.count() == 2
    assert Transaction.objects.filter(account__user=user).count() > 20


def test_re_running_adds_nothing_and_keeps_data():
    user = make_user()
    run("--email", user.email)
    before = Transaction.objects.filter(account__user=user).count()

    out = run("--email", user.email)

    assert "0 month(s)" in out
    assert Transaction.objects.filter(account__user=user).count() == before


def test_each_email_gets_different_data():
    one = make_user("one@example.com")
    two = make_user("two@example.com")

    run("--email", one.email, "--email", two.email)

    rows_one = set(
        Transaction.objects.filter(account__user=one).values_list(
            "booked_on", "amount", "description"
        )
    )
    rows_two = set(
        Transaction.objects.filter(account__user=two).values_list(
            "booked_on", "amount", "description"
        )
    )
    assert rows_one and rows_two and rows_one != rows_two


def test_draft_current_leaves_the_current_month_open():
    user = make_user()

    run("--email", user.email, "--draft-current")

    current = Review.objects.get(user=user, month=date(2026, 12, 1))
    assert current.status == Review.Status.DRAFT


def test_unknown_email_is_skipped_not_an_error():
    out = run("--email", "nobody@example.com")
    assert "no such account" in out
    assert not Review.objects.exists()


def test_emails_env_is_read_and_empty_can_be_skipped():
    user = make_user()
    with mock.patch.dict("os.environ", {"SEED_ACTIVITY_EMAILS": user.email}):
        run("--emails-env", "SEED_ACTIVITY_EMAILS")
    assert Review.objects.filter(user=user).count() == 4

    assert "nothing to do" in run("--emails-env", "MISSING_VAR", "--skip-if-empty")
    with pytest.raises(CommandError):
        run()


def test_same_email_same_profile():
    one = student_for(User(email="x@example.com", full_name="X"))
    two = student_for(User(email="X@example.com", full_name="X"))
    assert one.budget == two.budget and one.kaspi_last4 == two.kaspi_last4
