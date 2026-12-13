"""A7 calculation rules: loan proceeds are incoming money but not income."""

from datetime import date
from decimal import Decimal

from ledger.models import Kind, Transaction
from ledger.services.categories import kind_for
from ledger.services.overview import build_overview


def test_money_borrowed_is_a_loan():
    assert kind_for("Пополнение", Decimal("50000"), "Kaspi Кредит") == Kind.LOAN
    assert kind_for("Прочее", Decimal("30000"), "Несие беру") == Kind.LOAN
    assert kind_for("Other", Decimal("20000"), "Loan payout") == Kind.LOAN


def test_paying_a_loan_back_stays_spending_and_ordinary_top_ups_stay_income():
    assert kind_for("Покупка", Decimal("-9000"), "Погашение кредита") == Kind.PURCHASE
    assert kind_for("Пополнение", Decimal("5000"), "С Halyk") == Kind.TRANSFER_IN


def test_a_loan_is_counted_apart_from_income_and_spending(imported, accounts):
    from ledger.services import intake

    assert intake.submit(imported, cash="8000") == []
    imported.refresh_from_db()
    before = build_overview(imported)

    Transaction.objects.create(
        account=accounts[0],
        fingerprint="loan-test",
        booked_on=date(2026, 10, 3),
        amount=Decimal("50000.00"),
        operation="Пополнение",
        description="Kaspi Кредит",
        kind=kind_for("Пополнение", Decimal("50000"), "Kaspi Кредит"),
        category="Other",
    )
    after = build_overview(imported)

    assert after["loans"] == Decimal("50000.00")
    assert after["incoming"] == before["incoming"] + Decimal("50000.00")
    assert after["income"] == before["income"]
    assert after["spending"] == before["spending"]
    assert after["remaining"] == before["remaining"]
