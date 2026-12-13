"""A10-P04: product analytics events behind the Assignment 10 success metrics."""

from ..models import AnalyticsEvent

# Events the frontend may send. review_completed is written by the server only.
CLIENT_EVENTS = (
    AnalyticsEvent.Name.CATEGORY_DETAIL_OPENED,
    AnalyticsEvent.Name.LEARN_CARD_OPENED,
    AnalyticsEvent.Name.LEARN_VIDEO_PLAYED,
    AnalyticsEvent.Name.NEWS_OPENED,
)


def own_transfer_marked(tx, review, own):
    """D-05: the student changed a transfer after the overview opened, so the totals in
    review_completed are no longer the final ones. pilot_report reads the final totals.
    """
    return AnalyticsEvent.objects.create(
        user=tx.account.user,
        review=review,
        name=AnalyticsEvent.Name.OWN_TRANSFER_MARKED,
        properties={"own": own, "kind_before": tx.kind_before_own or tx.kind},
    )


def review_completed(review, overview):
    """Written once, when the overview of a complete review is first opened."""
    return AnalyticsEvent.objects.create(
        user=review.user,
        review=review,
        name=AnalyticsEvent.Name.REVIEW_COMPLETED,
        properties={
            "review_id": str(review.id),
            "accounts_count": len(overview["accounts"]),
            "transfers_excluded": overview["own_transfer_count"],
            "spending_total": str(overview["spending"]),
            "remaining_budget": str(overview["remaining"]),
        },
    )


def statement_imported(review, statement, ms):
    """A13 KR1.2: an upload that was read and saved. No file name or content."""
    return AnalyticsEvent.objects.create(
        user=review.user,
        review=review,
        name=AnalyticsEvent.Name.STATEMENT_IMPORTED,
        properties={
            "bank": statement.account.bank,
            "layout": statement.layout,
            "rows": statement.row_count,
            "ms": int(ms),
        },
    )


def statement_rejected(review, account, code):
    """A13 KR1.2: an upload that could not be read; the error code says why."""
    return AnalyticsEvent.objects.create(
        user=review.user,
        review=review,
        name=AnalyticsEvent.Name.STATEMENT_REJECTED,
        properties={"bank": account.bank, "code": code},
    )


def pass_changed(user, reserved):
    """A13 KR2.1: a Semester Pass reservation was made (True) or cancelled (False)."""
    name = (
        AnalyticsEvent.Name.PASS_RESERVED
        if reserved
        else AnalyticsEvent.Name.PASS_RESERVATION_CANCELLED
    )
    return AnalyticsEvent.objects.create(user=user, name=name, properties={})
