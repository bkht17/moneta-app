"""Shared types and helpers for bank statement parsers.

Parsers work on plain text lines so they can be tested without PDF files. The PDF
step (pdf.py) only turns an in-memory file into lines.
"""

import re
from dataclasses import dataclass, field
from datetime import date, datetime
from decimal import Decimal, InvalidOperation

from moneta_backend.i18n import tr


class StatementError(Exception):
    """A statement that cannot be used. `code` is stable for the frontend."""

    code = "invalid_statement"

    def __init__(self, message, code=None):
        super().__init__(message)
        if code:
            self.code = code


class UnsupportedLayout(StatementError):
    code = "unsupported_layout"


class PeriodNotFound(StatementError):
    code = "period_not_found"


class UnreadableRows(StatementError):
    code = "unreadable_rows"


class TotalsMismatch(StatementError):
    code = "totals_mismatch"


@dataclass
class ParsedRow:
    booked_on: date
    amount: Decimal
    operation: str
    description: str


@dataclass
class ParsedStatement:
    bank: str
    layout: str
    period_start: date
    period_end: date
    last4: str = ""
    rows: list[ParsedRow] = field(default_factory=list)


SPACES = "    "
AMOUNT_RE = r"[+\-−]?\s?\d[\d" + SPACES + r"]*,\d{2}"
DATE_RE = r"\d{2}\.\d{2}\.(?:\d{4}|\d{2})"
PERIOD_PATTERNS = (
    re.compile(rf"с\s+({DATE_RE})\s+по\s+({DATE_RE})", re.IGNORECASE),
    re.compile(rf"период\D{{0,20}}({DATE_RE})\s*[-–—]\s*({DATE_RE})", re.IGNORECASE),
    re.compile(rf"from\s+({DATE_RE})\s+to\s+({DATE_RE})", re.IGNORECASE),
    # Kazakh: "02.11.26ж. бастап 02.12.26ж. дейінгі кезең".
    re.compile(rf"({DATE_RE})(?:\s?ж\.)?\s+бастап\s+({DATE_RE})", re.IGNORECASE),
    re.compile(rf"кезең\D{{0,20}}({DATE_RE})\s*[-–—]\s*({DATE_RE})", re.IGNORECASE),
)
LONG_NUMBER_RE = re.compile(r"(?:KZ\d{2}[0-9A-Z]{13,})|\d[\d ]{7,}\d")


def parse_amount(text):
    """'- 2 500,00 ₸' -> Decimal('-2500.00')."""
    cleaned = text.replace("₸", "").replace("KZT", "").replace("−", "-")
    for ch in SPACES:
        cleaned = cleaned.replace(ch, "")
    cleaned = cleaned.replace(",", ".")
    try:
        return Decimal(cleaned)
    except InvalidOperation as exc:
        raise StatementError(tr("Unreadable amount: {text}", text=repr(text))) from exc


def parse_date(text):
    fmt = "%d.%m.%Y" if len(text) == 10 else "%d.%m.%y"
    return datetime.strptime(text, fmt).date()


def find_period(lines):
    for line in lines:
        for pattern in PERIOD_PATTERNS:
            match = pattern.search(line)
            if match:
                start, end = parse_date(match.group(1)), parse_date(match.group(2))
                if start <= end:
                    return start, end
    raise PeriodNotFound(
        tr(
            "The statement period was not found. Download the full statement for the "
            "month from the bank app."
        ),
    )


def is_period_line(line):
    return any(pattern.search(line) for pattern in PERIOD_PATTERNS)


def looks_like_row(line, date_re):
    """A line that starts with a row date and has an amount is meant to be a
    transaction. If the row pattern doesn't match it, the totals would be incomplete,
    so the parser must not skip it silently (A10-P02)."""
    start = re.match(rf"^{date_re}(?=\s)", line)
    if not start or is_period_line(line):
        return False
    return re.compile(AMOUNT_RE).search(line, start.end()) is not None


def check_unreadable(unreadable, bank):
    if not unreadable:
        return
    count = len(unreadable)
    rows = "1 row" if count == 1 else "{count} rows"
    raise UnreadableRows(
        tr(
            rows + " could not be read in this {bank} statement (first on {first}), so "
            "the totals would be incomplete and nothing was saved. Download the full "
            "statement again from the bank app and upload it. If the same rows still "
            "fail, the bank may have changed its layout.",
            count=count,
            bank=bank,
            first=unreadable[0],
        )
    )


def format_tenge(value):
    whole = f"{abs(value):,.2f}".replace(",", " ").replace(".", ",")
    return f"{'-' if value < 0 else ''}{whole} ₸"


def mask_numbers(text):
    """Keep only the last four digits of anything that looks like a card, phone or
    account number (NFR1: no full account numbers in stored records)."""

    def _mask(match):
        digits = re.sub(r"\D", "", match.group(0))
        return f"••{digits[-4:]}"

    return LONG_NUMBER_RE.sub(_mask, text)


# Kazakh PDFs often set "ә" with the Latin schwa (U+0259/U+018F) instead of the Cyrillic
# letter (U+04D9/U+04D8), so "Əртүрлі" would not match "Әртүрлі".
KAZAKH_LOOKALIKES = str.maketrans({"ə": "ә", "Ə": "Ә"})


def squash(text):
    return re.sub(r"\s+", " ", text.translate(KAZAKH_LOOKALIKES)).strip()
