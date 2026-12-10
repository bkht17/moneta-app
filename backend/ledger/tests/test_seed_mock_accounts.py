from datetime import date
from io import StringIO
from unittest import mock

import pytest
from django.core.management import call_command
from django.core.management.base import CommandError

from ledger.management.commands.seed_mock_accounts import mock_email, months_to_seed
from ledger.models import Review, Transaction
from users.models import User

pytestmark = pytest.mark.django_db

TODAY = date(2026, 12, 5)


def seed(*args):
    out = StringIO()
    with mock.patch("django.utils.timezone.localdate", return_value=TODAY):
        call_command("seed_mock_accounts", *args, stdout=out)
    return out.getvalue()


def test_months_are_three_full_months_and_the_current_one_so_far():
    assert months_to_seed(TODAY) == [
        (date(2026, 9, 1), 30),
        (date(2026, 10, 1), 31),
        (date(2026, 11, 1), 30),
        (date(2026, 12, 1), 4),
    ]
    assert months_to_seed(date(2026, 1, 1))[-1] == (date(2025, 12, 1), 31)


def test_creates_accounts_with_finished_reviews():
    seed("--count", "20", "--password", "mock-pass-123")

    assert User.objects.filter(email__startswith="student").count() == 20
    for n in range(1, 21):
        user = User.objects.get(email=mock_email(n))
        assert user.check_password("mock-pass-123")
        assert user.full_name
        reviews = Review.objects.filter(user=user)
        assert reviews.count() == 4
        current = reviews.get(month=date(2026, 12, 1))
        expected = Review.Status.DRAFT if n >= 19 else Review.Status.COMPLETE
        assert current.status == expected
        assert (
            reviews.exclude(month=date(2026, 12, 1))
            .filter(status=Review.Status.COMPLETE)
            .count()
            == 3
        )
        assert Transaction.objects.filter(account__user=user).count() > 20


def test_same_data_on_every_run():
    seed("--count", "1", "--password", "mock-pass-123")
    first = sorted(
        Transaction.objects.values_list("booked_on", "amount", "description")
    )
    seed("--count", "1", "--password", "mock-pass-123")
    assert (
        sorted(Transaction.objects.values_list("booked_on", "amount", "description"))
        == first
    )


def test_if_missing_keeps_data_and_resets_the_password():
    seed("--count", "1", "--password", "mock-pass-123")
    user = User.objects.get(email=mock_email(1))

    seed("--count", "1", "--password", "new-pass-456", "--if-missing")

    user.refresh_from_db()
    assert user.check_password("new-pass-456")
    assert Review.objects.filter(user=user).count() == 4


def test_without_password_fails_or_skips():
    with pytest.raises(CommandError):
        seed("--password", "")
    assert "not set" in seed("--password", "", "--skip-without-password")
    assert not User.objects.filter(email__startswith="student").exists()


def test_prune_deletes_mock_accounts_above_the_count():
    seed("--count", "5", "--password", "mock-pass-123")
    assert User.objects.filter(email__startswith="student").count() == 5

    seed("--count", "1", "--prune", "--if-missing", "--password", "mock-pass-123")

    remaining = set(
        User.objects.filter(email__startswith="student").values_list("email", flat=True)
    )
    assert remaining == {mock_email(1)}
    # student01's data is untouched by the prune.
    assert Review.objects.filter(user__email=mock_email(1)).count() == 4
