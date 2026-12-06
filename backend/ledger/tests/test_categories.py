import pytest

from ledger.models import Kind
from ledger.services.categories import CATEGORIES, KEYWORDS, OTHER, category_for


def test_every_keyword_group_is_a_category_the_student_can_pick():
    assert {name for name, _ in KEYWORDS} <= set(CATEGORIES)
    assert OTHER in CATEGORIES


@pytest.mark.parametrize(
    ("description", "category"),
    [
        # Rows that used to land in "Other".
        ("ANTHROPIC* CLAUDE SUB", "Subscriptions"),
        ("Fix Price", "Household"),
        ("SULPAK Almaty", "Electronics"),
        ("Технодом Алматы", "Electronics"),
        ("Sportmaster", "Sports and fitness"),
        ("World Class Esentai", "Sports and fitness"),
        ("Sephora Mega", "Beauty and care"),
        ("Air Astana", "Travel"),
        ("Hotel Ritz", "Travel"),
        ("Алсеко оплата", "Bills and utilities"),
        ("Коммунальные услуги", "Bills and utilities"),
        ("Helios АЗС 12", "Transport"),
        ("Europharma", "Health"),
        ("McDonald's", "Cafés"),
        ("Udemy", "Study"),
        ("Arbuz.kz", "Groceries"),
        # Existing behaviour stays the same.
        ("Magnum Cash&Carry", "Groceries"),
        ("Glovo", "Food delivery"),
        ("Coffee Boom", "Cafés"),
        ("ONAY.KZ", "Transport"),
        # A word that is only part of another one is not a match.
        ("Almaty Transport Company", OTHER),
        ("ТОО Жайык - AS", OTHER),
    ],
)
def test_purchases_get_the_expected_category(description, category):
    assert category_for(Kind.PURCHASE, description) == category
