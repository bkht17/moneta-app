"""A10-P01: mark a single transfer as the student's own money.

Pairs of transfers are found automatically only when both accounts are in the review
(reconcile.py). In a one-account review the other side is missing, so a transfer to
the student's own card at another bank would count as spending. The student can mark
such a row as their own: it stays visible but counts 0 in spending and income. The
mark can be undone, which restores the kind and the default category.
"""

from django.db import transaction

from moneta_backend.i18n import tr

from ..models import Kind, Review
from .categories import OWN_TRANSFERS, category_for
from .intake import month_end

MARKABLE_KINDS = (Kind.TRANSFER_OUT, Kind.TRANSFER_IN)


class OwnTransferError(ValueError):
    code = "not_a_transfer"


class ReviewNotComplete(OwnTransferError):
    code = "review_not_complete"


def toggle_for(tx):
    """What the overview offers for this row: "mark", "unmark" or None."""
    if tx.excluded_reason:
        return None
    if tx.kind in MARKABLE_KINDS:
        return "mark"
    if tx.kind == Kind.OWN_TRANSFER and tx.kind_before_own:
        return "unmark"
    return None


def complete_review_for(tx):
    """A complete review of the owner whose period includes this transaction."""
    reviews = Review.objects.filter(
        user=tx.account.user,
        status=Review.Status.COMPLETE,
        accounts=tx.account,
        month__lte=tx.booked_on,
        cutoff_date__isnull=False,
    )
    for review in reviews:
        if tx.booked_on <= month_end(review.month):
            return review
    return None


@transaction.atomic
def set_own_transfer(tx, own):
    if complete_review_for(tx) is None:
        raise ReviewNotComplete(
            tr("Finish the review first. Own transfers can be marked on the overview.")
        )
    toggle = toggle_for(tx)
    if own:
        if toggle != "mark":
            raise OwnTransferError(
                tr(
                    "Only transfers can be marked as your own. Purchases, withdrawals "
                    "and refunds stay as they are."
                )
            )
        tx.kind_before_own = tx.kind
        tx.kind = Kind.OWN_TRANSFER
        tx.category = OWN_TRANSFERS
    else:
        if toggle != "unmark":
            raise OwnTransferError(tr("This row isn't marked as your own transfer."))
        tx.kind = tx.kind_before_own
        tx.kind_before_own = ""
        tx.category = category_for(tx.kind, tx.description)
    tx.category_set_by_user = False
    tx.save(
        update_fields=["kind", "kind_before_own", "category", "category_set_by_user"]
    )
    return tx
