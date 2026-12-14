from datetime import date
from decimal import Decimal

import pytest

from ledger.parsers import PeriodNotFound, UnsupportedLayout, parse_lines
from ledger.parsers.base import (
    TotalsMismatch,
    UnreadableRows,
    mask_numbers,
    parse_amount,
)
from ledger.models import Kind
from ledger.samples import (
    halyk_lines,
    halyk_lines_kk,
    halyk_lines_short,
    kaspi_lines,
    kaspi_lines_en,
    kaspi_lines_kk,
)
from ledger.services.categories import category_for, kind_for


def test_kaspi_sample_is_parsed():
    statement = parse_lines(kaspi_lines())

    assert statement.bank == "kaspi"
    assert statement.last4 == "1234"
    assert (statement.period_start, statement.period_end) == (
        date(2026, 10, 1),
        date(2026, 10, 15),
    )
    assert len(statement.rows) == 8
    first = statement.rows[0]
    assert first.amount == Decimal("42000.00")
    assert first.operation == "Пополнение"
    assert statement.rows[1].amount == Decimal("-6200.00")
    assert statement.rows[-1].operation == "Снятие"


def test_kaspi_english_statement_is_parsed():
    statement = parse_lines(kaspi_lines_en())

    assert statement.bank == "kaspi"
    assert statement.last4 == "1234"
    assert statement.period_end == date(2026, 10, 15)
    assert [r.operation for r in statement.rows] == [
        "Пополнение",
        "Покупка",
        "Пополнение",
        "Перевод",
        "Покупка",
        "Снятие",
    ]
    # Summary lines such as "Purchases - 10 800,00 ₸" are not transactions.
    assert len(statement.rows) == 6


def test_kaspi_kazakh_statement_is_parsed():
    statement = parse_lines(kaspi_lines_kk())

    assert statement.bank == "kaspi"
    assert statement.last4 == "1234"
    assert (statement.period_start, statement.period_end) == (
        date(2026, 10, 1),
        date(2026, 10, 15),
    )
    assert [r.operation for r in statement.rows] == [
        "Пополнение",
        "Покупка",
        "Покупка",
        "Покупка",
        "Снятие",
    ]
    assert statement.rows[1].amount == Decimal("-6200.00")


def test_halyk_kazakh_statement_is_parsed():
    statement = parse_lines(halyk_lines_kk())

    assert statement.bank == "halyk"
    assert statement.last4 == "5678"
    assert statement.period_end == date(2026, 10, 18)
    assert [r.amount for r in statement.rows] == [
        Decimal("-2000.00"),
        Decimal("-3000.00"),
        Decimal("-4500.00"),
    ]


def test_halyk_short_layout_takes_the_sign_from_the_amount():
    statement = parse_lines(halyk_lines_short())

    assert [(r.operation, r.amount) for r in statement.rows] == [
        ("Пополнение", Decimal("20000.00")),
        ("Покупка", Decimal("-2000.00")),
        ("Возврат", Decimal("2500.00")),
    ]


def test_unrecognised_halyk_file_says_which_bank_it_looks_like():
    with pytest.raises(UnsupportedLayout) as exc:
        parse_lines(
            ["Halyk Bank", "Справка о наличии счета", "с 01.10.2026 по 18.10.2026"]
        )
    assert "Halyk" in str(exc.value)
    assert "Kazakh" in str(exc.value)


def test_atm_deposit_is_own_money_not_income():
    assert kind_for("Пополнение", Decimal("5000"), "At Kaspi ATM") == Kind.OWN_TRANSFER
    assert kind_for("Пополнение", Decimal("42000"), "Stipend KBTU") == Kind.TRANSFER_IN


@pytest.mark.parametrize(
    "description, category",
    [
        ("Додо пицца", "Cafés"),
        ("Popeyes", "Cafés"),
        ("Вузы и колледжи", "Study"),
        ("Магазин Сымбат", "Groceries"),
        ("Магазин одежды", "Clothing"),
        ("YANDEX.GO", "Transport"),
    ],
)
def test_category_keywords(description, category):
    assert category_for(Kind.PURCHASE, description) == category


def test_halyk_sample_is_parsed_with_signs_from_credit_and_debit():
    statement = parse_lines(halyk_lines())

    assert statement.bank == "halyk"
    assert statement.last4 == "5678"
    assert statement.period_end == date(2026, 10, 18)
    assert len(statement.rows) == 8
    assert statement.rows[0].amount == Decimal("20000.00")
    assert statement.rows[0].operation == "Пополнение"
    assert statement.rows[1].amount == Decimal("-2000.00")


def test_halyk_wrapped_description_is_joined():
    lines = halyk_lines()
    header_end = 5
    lines.insert(header_end + 2, "продолжение описания")
    statement = parse_lines(lines)

    assert statement.rows[1].description.endswith("продолжение описания")
    assert len(statement.rows) == 8


def test_halyk_statement_mentioning_kaspi_is_not_read_as_kaspi():
    assert parse_lines(halyk_lines()).bank == "halyk"


def test_unknown_layout_is_rejected():
    with pytest.raises(UnsupportedLayout):
        parse_lines(["Some other bank", "Выписка за период с 01.10.2026 по 15.10.2026"])


def test_missing_period_is_reported():
    lines = [line for line in kaspi_lines() if "период" not in line]
    lines.insert(0, "Выписка по Kaspi Gold")
    with pytest.raises(PeriodNotFound):
        parse_lines(lines)


@pytest.mark.parametrize(
    "text, expected",
    [
        ("- 2 500,00 ₸", Decimal("-2500.00")),
        ("+ 42 000,00", Decimal("42000.00")),
        ("−700,00", Decimal("-700.00")),
        ("1 234 567,89 KZT", Decimal("1234567.89")),
    ],
)
def test_parse_amount(text, expected):
    assert parse_amount(text) == expected


def test_long_numbers_are_masked():
    masked = mask_numbers("Перевод KZ12345678901234567890 на 4400 4301 2345 6789")
    assert "1234567890" not in masked
    assert "••7890" in masked
    assert "••6789" in masked


# --- A10-P02: imports are complete or rejected ------------------------------------
#
# The statements below are SYNTHETIC: generated rows with invented descriptions and
# amounts, not real bank files. Each generator also returns the reference row count
# and sum, so the parser output can be compared with what was generated.

KASPI_OPS = (
    ("Покупка", "Покупки", -1),
    ("Пополнение", "Пополнения", 1),
    ("Перевод", "Переводы", -1),
    ("Снятие", "Снятия", -1),
)


def tenge(value):
    """Decimal('-1234.50') -> '- 1 234,50' in the statement's own format."""
    sign = "-" if value < 0 else "+"
    whole = f"{abs(value):,.2f}".replace(",", " ").replace(".", ",")
    return f"{sign} {whole}"


def synthetic_kaspi(n, seed=7, with_summary=True):
    import random

    rnd = random.Random(seed)
    rows, totals = [], {}
    for i in range(n):
        op, plural, sign = KASPI_OPS[rnd.randrange(len(KASPI_OPS))]
        amount = Decimal(rnd.randrange(100, 5_000_000)) / 100 * sign
        day = 1 + i % 28
        rows.append(f"{day:02d}.10.26 {tenge(amount)} ₸ {op} Synthetic shop {i}")
        totals[plural] = totals.get(plural, Decimal("0")) + amount
    summary = [f"{plural} {tenge(total)} ₸" for plural, total in totals.items()]
    lines = [
        "АО «Kaspi Bank»",
        "ВЫПИСКА по Kaspi Gold за период с 01.10.26 по 28.10.26",
        "Номер карты: *1234",
        *(["Краткое содержание операций по карте:", *summary] if with_summary else []),
        "Дата Сумма Операция Детали",
        *rows,
    ]
    reference = sum(totals.values(), Decimal("0"))
    return lines, n, reference


def synthetic_halyk(n, seed=11):
    import random

    rnd = random.Random(seed)
    rows, reference = [], Decimal("0")
    for i in range(n):
        amount = Decimal(rnd.randrange(100, 5_000_000)) / 100
        incoming = rnd.random() < 0.2
        signed = amount if incoming else -amount
        credit, debit = (amount, Decimal("0")) if incoming else (Decimal("0"), amount)
        day = 1 + i % 28

        def fmt(v):
            return tenge(v).lstrip("+ ").replace("- ", "-")

        rows.append(
            f"{day:02d}.10.2026 {day:02d}.10.2026 Synthetic merchant {i} "
            f"{fmt(signed)} KZT {fmt(credit)} {fmt(debit)} 0,00 *5678"
        )
        reference += signed
    lines = [
        "АО «Народный сберегательный банк Казахстана» Halyk Bank",
        "Выписка по карточному счету",
        "за период с 01.10.2026 по 28.10.2026",
        "Карта: Visa *5678",
        "Дата проведения операции Дата обработки операции Описание операции "
        "Сумма операции Валюта операции Приход Расход Комиссия № карточки",
        *rows,
        "Итого:",
    ]
    return lines, n, reference


@pytest.mark.parametrize("size", [50, 100, 500])
def test_synthetic_kaspi_statement_row_count_and_sum(size):
    lines, count, reference = synthetic_kaspi(size)

    statement = parse_lines(lines)

    assert len(statement.rows) == count
    assert sum(r.amount for r in statement.rows) == reference


@pytest.mark.parametrize("size", [50, 100, 500])
def test_synthetic_halyk_statement_row_count_and_sum(size):
    lines, count, reference = synthetic_halyk(size)

    statement = parse_lines(lines)

    assert len(statement.rows) == count
    assert sum(r.amount for r in statement.rows) == reference


def test_kaspi_summary_matching_the_rows_is_accepted():
    # kaspi_lines_en() says "Purchases - 10 800,00 ₸": 6 200 + 4 600.
    assert len(parse_lines(kaspi_lines_en()).rows) == 6


def test_kaspi_summary_that_disagrees_with_the_rows_is_rejected():
    lines = [
        line.replace("Purchases - 10 800,00", "Purchases - 15 000,00")
        for line in kaspi_lines_en()
    ]
    with pytest.raises(TotalsMismatch) as exc:
        parse_lines(lines)
    assert exc.value.code == "totals_mismatch"
    assert "15 000,00" in str(exc.value)
    assert "10 800,00" in str(exc.value)


def test_kaspi_statement_missing_a_row_is_rejected():
    lines, _, _ = synthetic_kaspi(50)
    with pytest.raises(TotalsMismatch):
        parse_lines(lines[:-1])


def test_kaspi_row_that_cannot_be_read_is_not_skipped():
    lines = kaspi_lines() + ["07.10.26 - 1 800,00 ₸ Оплата Yandex Go"]
    with pytest.raises(UnreadableRows) as exc:
        parse_lines(lines)
    assert exc.value.code == "unreadable_rows"
    assert str(exc.value).startswith("1 row could not be read")


def test_halyk_rows_that_cannot_be_read_are_counted():
    lines = halyk_lines()
    lines.insert(6, "07.10.2026 Yandex Go 1 800,00")
    lines.insert(7, "08.10.2026 Glovo 2 400,00")
    with pytest.raises(UnreadableRows) as exc:
        parse_lines(lines)
    assert str(exc.value).startswith("2 rows could not be read")


def test_header_and_period_lines_are_not_unreadable_rows():
    lines = kaspi_lines() + [
        "01.10.26 - 15.10.26",
        "15.10.26 Дата формирования выписки",
    ]
    assert len(parse_lines(lines).rows) == 8


# --- A12 T04: layout of a real Kaspi Gold statement (structure only, no real data) ---


def kaspi_with_real_layout(
    opening="+ 10 000,00", closing="+ 7 000,00", topups="+ 42 000,00"
):
    """kaspi_lines() with the summary block laid out as in a real statement: two
    columns per line and the balance at the start and end of the period."""
    lines = kaspi_lines()
    header = lines[:4]
    rows = lines[4:]
    return (
        header
        + [
            f"Доступно на 01.10.26 {opening} ₸ Остаток зарплатных денег 0,00 ₸",
            f"Пополнения {topups} ₸ Другие пополнения 0,00 ₸",
            "Поступления со своих счетов + 0,00 ₸ Итого 0,00 ₸",
            "Переводы - 20 000,00 ₸",
            "Переводы на свои счета + 0,00 ₸",
            "Покупки - 15 000,00 ₸",
            "Снятия - 10 000,00 ₸",
            "Доступно на 15.10.26 " + closing + " ₸",
        ]
        + rows
    )


def test_real_layout_with_matching_balance_is_accepted():
    # 10 000 + 42 000 - 20 000 - 15 000 - 10 000 = 7 000
    assert len(parse_lines(kaspi_with_real_layout()).rows) == 8


def test_balance_that_does_not_add_up_is_rejected():
    with pytest.raises(TotalsMismatch) as exc:
        parse_lines(kaspi_with_real_layout(closing="+ 7 500,00"))
    assert "balance" in str(exc.value)
    assert "7 000,00" in str(exc.value)


def test_two_column_summary_line_is_checked():
    with pytest.raises(TotalsMismatch) as exc:
        parse_lines(kaspi_with_real_layout(topups="+ 41 000,00", closing="+ 6 000,00"))
    assert "Пополнения" in str(exc.value)


def kaspi_real_kazakh(closing="+ 3 800,00"):
    """A Kazakh Kaspi Gold statement as the app exports it: "Зат сатып алу" for
    purchases, the date before "қолжетімді", "ж." after dates and a Latin "ə"."""
    return [
        "02.11.26 бастап 02.12.26 дейінгі кезең үшін Kaspi Gold бойынша үзінді көшірме "
        "қоса тіркеледі.",
        "02.11.26ж. бастап 02.12.26ж. дейінгі кезеңге Kaspi Gold бойынша",
        "ҮЗІНДІ КӨШІРМЕ",
        "Карта нөмірі: *4321",
        "02.11.26ж. қолжетімді: + 1 000,00 ₸ Жалақылық ақшаның қалдығы 0,00 ₸",
        "Толықтыру + 10 000,00 ₸ Басқа толықтырулар 0,00 ₸",
        "Өз шоттарыңыздан түскені + 0,00 ₸ Жиынтығы 0,00 ₸",
        "Аударым - 1 700,00 ₸",
        "Зат сатып алу - 3 500,00 ₸",
        "Ақша алу - 2 000,00 ₸",
        "Əртүрлі + 0,00 ₸",
        f"02.12.26ж. қолжетімді: {closing} ₸",
        "Күні Сомасы Операция Толығырақ",
        "02.12.26 - 3 000,00 ₸ Зат сатып алу MAGNUM",
        "01.12.26 - 1 700,00 ₸ Аударым Асан Б.",
        "10.11.26 + 10 000,00 ₸ Толықтыру Kaspi банкоматында",
        "05.11.26 - 2 000,00 ₸ Ақша алу Банкомат",
        "03.11.26 - 500,00 ₸ Зат сатып алу ONAY.KZ",
    ]


def test_real_kazakh_kaspi_statement_is_parsed():
    statement = parse_lines(kaspi_real_kazakh())

    assert statement.last4 == "4321"
    assert (statement.period_start, statement.period_end) == (
        date(2026, 11, 2),
        date(2026, 12, 2),
    )
    assert [r.operation for r in statement.rows] == [
        "Покупка",
        "Перевод",
        "Пополнение",
        "Снятие",
        "Покупка",
    ]
    assert statement.rows[0].description == "MAGNUM"


def test_real_kazakh_kaspi_balance_is_checked():
    with pytest.raises(TotalsMismatch):
        parse_lines(kaspi_real_kazakh(closing="+ 4 800,00"))


# --- Money between the client's own Kaspi accounts (e.g. a Kaspi Deposit) ---


def kaspi_own_accounts_en(closing="+ 7 000,00"):
    """An English Kaspi Gold statement with moves to and from a Kaspi Deposit, laid out
    as the app exports it: the operation name is wrapped, leaving "account" alone on
    the next line. Structure only, no real data."""
    return [
        "Kaspi Gold",
        "balance statement for the period from 01.12.26 to 14.12.26",
        "Card number: *1234",
        "Card balance 01.12.26 + 10 000,00 ₸ Salary 0,00 ₸",
        "Replenishment + 5 000,00 ₸ Other deposits 0,00 ₸",
        "Receipts from your accounts + 33 000,00 ₸ Total 0,00 ₸",
        "Credit proceeds + 0,00 ₸",
        "Transfers - 1 000,00 ₸",
        "Transfers to your accounts - 32 000,00 ₸",
        "Purchases - 8 000,00 ₸",
        "Withdrawals + 0,00 ₸",
        "Others + 0,00 ₸",
        f"Card balance 14.12.26 {closing} ₸",
        "Date Amount Transaction Details",
        "13.12.26 + 32 000,00 ₸ Receipt from your From Kaspi Deposit",
        "account",
        "12.12.26 - 8 000,00 ₸ Purchases MAGNUM",
        "10.12.26 + 1 000,00 ₸ Receipt from your From Kaspi Deposit",
        "account",
        "05.12.26 + 5 000,00 ₸ Replenishment Асан Б.",
        "04.12.26 - 1 000,00 ₸ Transfers Асан Б.",
        "03.12.26 - 32 000,00 ₸ Transfer to your To Kaspi Deposit",
        "account",
    ]


def test_kaspi_moves_between_own_accounts_are_read():
    # 10 000 + 32 000 - 8 000 + 1 000 + 5 000 - 1 000 - 32 000 = 7 000
    statement = parse_lines(kaspi_own_accounts_en())

    assert [(r.operation, r.amount) for r in statement.rows] == [
        ("Поступление со своего счёта", Decimal("32000.00")),
        ("Покупка", Decimal("-8000.00")),
        ("Поступление со своего счёта", Decimal("1000.00")),
        ("Пополнение", Decimal("5000.00")),
        ("Перевод", Decimal("-1000.00")),
        ("Перевод на свой счёт", Decimal("-32000.00")),
    ]
    assert statement.rows[0].description == "From Kaspi Deposit"
    assert statement.rows[-1].description == "To Kaspi Deposit"


def test_kaspi_own_account_totals_are_checked_on_their_own():
    # The summary says 33 000 came from own accounts; a misread row must not slip by.
    lines = [
        line.replace("+ 1 000,00 ₸ Receipt", "+ 2 000,00 ₸ Receipt")
        for line in kaspi_own_accounts_en(closing="+ 8 000,00")
    ]
    with pytest.raises(TotalsMismatch) as exc:
        parse_lines(lines)
    assert "Receipts from your accounts" in str(exc.value)


def test_kaspi_russian_own_account_rows_are_read():
    lines = kaspi_with_real_layout(opening="+ 10 000,00", closing="+ 7 000,00")
    lines = [
        line.replace(
            "Поступления со своих счетов + 0,00", "Поступления со своих счетов + 500,00"
        ).replace("Переводы на свои счета + 0,00", "Переводы на свои счета - 500,00")
        for line in lines
    ] + [
        "02.10.26 + 500,00 ₸ Поступление со своего Kaspi Депозит",
        "счёта",
        "02.10.26 - 500,00 ₸ Перевод на свой счёт Kaspi Депозит",
    ]
    rows = parse_lines(lines).rows
    assert [r.operation for r in rows[-2:]] == [
        "Поступление со своего счёта",
        "Перевод на свой счёт",
    ]


def test_moves_between_own_accounts_are_neither_spending_nor_income():
    assert (
        kind_for("Поступление со своего счёта", Decimal("32000")) == Kind.OWN_TRANSFER
    )
    assert kind_for("Перевод на свой счёт", Decimal("-32000")) == Kind.OWN_TRANSFER
    # A plain transfer is still a transfer.
    assert kind_for("Перевод", Decimal("-1000")) == Kind.TRANSFER_OUT
