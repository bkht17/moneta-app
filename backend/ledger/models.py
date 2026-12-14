import uuid

from django.conf import settings
from django.db import models


class Bank(models.TextChoices):
    KASPI = "kaspi", "Kaspi"
    HALYK = "halyk", "Halyk"


class BankAccount(models.Model):
    """An account the student declares (F1). Only a label and the last four digits
    are kept, never the full card or IBAN number (NFR1)."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="accounts"
    )
    bank = models.CharField(max_length=16, choices=Bank.choices)
    label = models.CharField(max_length=60)
    last4 = models.CharField(max_length=4, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "bank_accounts"
        ordering = ("created_at",)

    def __str__(self):
        return self.label


class Review(models.Model):
    """One combined spending review for a budget month (UC1)."""

    class Status(models.TextChoices):
        DRAFT = "draft", "Draft"
        NEEDS_CONFIRMATION = "needs_confirmation", "Needs confirmation"
        COMPLETE = "complete", "Complete"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="reviews"
    )
    month = models.DateField(help_text="First day of the budget month")
    budget_kzt = models.DecimalField(max_digits=12, decimal_places=2)
    accounts = models.ManyToManyField(BankAccount, related_name="reviews")
    status = models.CharField(
        max_length=24, choices=Status.choices, default=Status.DRAFT
    )
    cutoff_date = models.DateField(null=True, blank=True)
    # Null means "not declared": a blank cash field never silently becomes 0 (F1).
    cash_kzt = models.DecimalField(
        max_digits=12, decimal_places=2, null=True, blank=True
    )
    later_cash_kzt = models.DecimalField(
        max_digits=12, decimal_places=2, null=True, blank=True
    )
    later_cash_until = models.DateField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    intake_completed_at = models.DateTimeField(null=True, blank=True)
    completed_at = models.DateTimeField(null=True, blank=True)
    overview_opened_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "reviews"
        ordering = ("-created_at",)


class StatementImport(models.Model):
    """Metadata about an uploaded statement. The PDF itself is never stored."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    account = models.ForeignKey(
        BankAccount, on_delete=models.CASCADE, related_name="statements"
    )
    review = models.ForeignKey(
        Review,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="statements",
    )
    period_start = models.DateField()
    period_end = models.DateField()
    file_name = models.CharField(max_length=120)
    row_count = models.PositiveIntegerField()
    new_rows = models.PositiveIntegerField(default=0)
    layout = models.CharField(max_length=32)
    imported_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "statement_imports"
        ordering = ("period_start",)


class Kind(models.TextChoices):
    PURCHASE = "purchase", "Purchase"
    INCOME = "income", "Income"
    TRANSFER_OUT = "transfer_out", "Transfer out"
    TRANSFER_IN = "transfer_in", "Transfer in"
    OWN_TRANSFER = "own_transfer", "Own-account transfer"
    WITHDRAWAL = "withdrawal", "Cash withdrawal"
    REFUND = "refund", "Refund"
    # A7 calculation rules: money borrowed is incoming, but it is not income.
    LOAN = "loan", "Loan"


class Transaction(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    account = models.ForeignKey(
        BankAccount, on_delete=models.CASCADE, related_name="transactions"
    )
    statement = models.ForeignKey(
        StatementImport,
        on_delete=models.SET_NULL,
        null=True,
        related_name="transactions",
    )
    booked_on = models.DateField()
    amount = models.DecimalField(
        max_digits=12, decimal_places=2, help_text="Signed, KZT"
    )
    operation = models.CharField(max_length=60, blank=True)
    description = models.CharField(max_length=255, blank=True)
    kind = models.CharField(max_length=16, choices=Kind.choices)
    category = models.CharField(max_length=40)
    category_set_by_user = models.BooleanField(default=False)
    # Set when the student marks a transfer as their own (A10-P01), so the mark can be
    # undone even when the other account is not in the review.
    kind_before_own = models.CharField(max_length=16, blank=True, default="")
    # Stable identity of a source row: repeat imports of the same row update it
    # instead of adding it again (F2).
    fingerprint = models.CharField(max_length=64)
    excluded_reason = models.CharField(max_length=32, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "transactions"
        ordering = ("booked_on", "created_at")
        constraints = [
            models.UniqueConstraint(
                fields=("account", "fingerprint"),
                name="uniq_tx_fingerprint_per_account",
            )
        ]
        indexes = [models.Index(fields=("account", "booked_on"))]


class ReviewFlag(models.Model):
    """An item the student must confirm before the total is shown (F2-AC2)."""

    class Type(models.TextChoices):
        POSSIBLE_DUPLICATE = "possible_duplicate", "Possible duplicate"
        POSSIBLE_OWN_TRANSFER = "possible_own_transfer", "Possible own transfer"

    class Resolution(models.TextChoices):
        KEEP_BOTH = "keep_both", "Two separate purchases"
        SAME_PURCHASE = "same_purchase", "The same purchase twice"
        OWN_TRANSFER = "own_transfer", "My own transfer"
        NOT_OWN_TRANSFER = "not_own_transfer", "Not my own transfer"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    review = models.ForeignKey(Review, on_delete=models.CASCADE, related_name="flags")
    type = models.CharField(max_length=32, choices=Type.choices)
    first = models.ForeignKey(Transaction, on_delete=models.CASCADE, related_name="+")
    second = models.ForeignKey(Transaction, on_delete=models.CASCADE, related_name="+")
    resolution = models.CharField(
        max_length=24, choices=Resolution.choices, blank=True, default=""
    )
    resolved_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "review_flags"
        ordering = ("first__booked_on",)


class AnalyticsEvent(models.Model):
    """A product event for the success metrics in Assignment 10 (A10-P04).

    Only ids, counts and totals are kept: no descriptions, file names or card numbers.
    Events belong to the user, so "Delete my data" removes them too."""

    class Name(models.TextChoices):
        REVIEW_COMPLETED = "review_completed", "Review completed"
        CATEGORY_DETAIL_OPENED = "category_detail_opened", "Category detail opened"
        LEARN_CARD_OPENED = "learn_card_opened", "Learning card opened"
        LEARN_VIDEO_PLAYED = "learn_video_played", "Learning video played"
        OWN_TRANSFER_MARKED = "own_transfer_marked", "Own transfer marked or undone"
        NEWS_OPENED = "news_opened", "News headline opened"
        # A13 KR1.2: every upload attempt, so imports without error ÷ attempts is
        # countable. Only the bank, layout or error code and the row count are kept.
        STATEMENT_IMPORTED = "statement_imported", "Statement imported"
        STATEMENT_REJECTED = "statement_rejected", "Statement rejected"
        # A13 KR2.1: a Semester Pass reservation and its cancellation (no payment).
        PASS_RESERVED = "pass_reserved", "Pass reserved"
        PASS_RESERVATION_CANCELLED = (
            "pass_reservation_cancelled",
            "Pass reservation cancelled",
        )

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="events"
    )
    review = models.ForeignKey(
        Review, on_delete=models.CASCADE, null=True, blank=True, related_name="events"
    )
    name = models.CharField(max_length=40, choices=Name.choices)
    properties = models.JSONField(default=dict, blank=True)
    # Invented by add_daily_activity for demo accounts. Kept apart from real use:
    # reports and the "opened the app" count skip them, the CSV lists them separately.
    generated = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "analytics_events"
        ordering = ("created_at",)
        indexes = [models.Index(fields=("name", "created_at"))]


class PassReservation(models.Model):
    """A13 TH-03/LA-02: a student reserves the Semester Pass before payment exists.

    No money is taken and nothing renews. One reservation per student; cancelling
    deletes it, and "Delete my data" removes it with the account."""

    PRICE_KZT = 2990

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        primary_key=True,
        related_name="pass_reservation",
    )
    price_kzt = models.PositiveIntegerField(default=PRICE_KZT)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "pass_reservations"


class ActivityDay(models.Model):
    """One row per student per day they were active, for DAU/MAU.

    APP: the student opened MONETA that day (or did something in it).
    DEMO: add_daily_activity or seed_activity added invented purchases to the account
    for that day. Charts show the two apart, so demo activity is never mistaken for
    real use. Days are calendar days in Asia/Almaty."""

    class Source(models.TextChoices):
        APP = "app", "Opened the app"
        DEMO = "demo", "Generated demo activity"

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="active_days"
    )
    day = models.DateField()
    source = models.CharField(max_length=8, choices=Source.choices)

    class Meta:
        db_table = "activity_days"
        constraints = [
            models.UniqueConstraint(
                fields=("user", "day", "source"), name="one_activity_row_per_day"
            )
        ]
        indexes = [models.Index(fields=("day", "source"))]
