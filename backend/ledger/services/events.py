"""A10-P04: product analytics events behind the Assignment 10 success metrics."""

from ..models import AnalyticsEvent

# Events the frontend may send. review_completed is written by the server only.
CLIENT_EVENTS = (AnalyticsEvent.Name.CATEGORY_DETAIL_OPENED,)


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
