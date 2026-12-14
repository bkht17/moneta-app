"""A11-T06/T10: what each pilot account did, from the stored analytics events.

This counts actions the app can see: a completed review, its totals at first opening
and now, own-transfer marks, category opens and learning content use. Whether a
participant needed a hint is recorded on the observation sheet, not here, so independent
completion combines both sources.
"""

import csv

from django.core.management.base import BaseCommand
from django.db.models import Count, Q

from ledger.models import AnalyticsEvent, Review
from ledger.services.overview import build_overview

from .seed_pilot import pilot_users

FIELDS = (
    "email",
    "completed_reviews",
    "review_completed_events",
    "first_open_spending",
    "own_transfer_marks",
    "final_spending",
    "final_remaining",
    "final_transfers_excluded",
    "category_opens",
    "learn_card_opens",
    "learn_video_plays",
)


def count(name):
    return Count("events", filter=Q(events__name=name, events__generated=False))


def pilot_rows():
    """One row per pilot login.

    first_open_spending comes from review_completed, written when the overview first
    opens. A student usually marks the own transfer after that, so the final_* columns
    are recalculated from the review as it is now (D-05)."""
    Name = AnalyticsEvent.Name
    users = pilot_users().annotate(
        review_completed_events=count(Name.REVIEW_COMPLETED),
        own_transfer_marks=count(Name.OWN_TRANSFER_MARKED),
        category_opens=count(Name.CATEGORY_DETAIL_OPENED),
        learn_card_opens=count(Name.LEARN_CARD_OPENED),
        learn_video_plays=count(Name.LEARN_VIDEO_PLAYED),
    )
    for user in users:
        first = (
            AnalyticsEvent.objects.filter(
                user=user, name=Name.REVIEW_COMPLETED, generated=False
            )
            .order_by("created_at")
            .first()
        )
        complete = Review.objects.filter(user=user, status=Review.Status.COMPLETE)
        latest = complete.order_by("-completed_at").first()
        final = build_overview(latest) if latest else {}
        yield {
            "email": user.email,
            "completed_reviews": complete.count(),
            "review_completed_events": user.review_completed_events,
            "first_open_spending": (
                first.properties.get("spending_total", "") if first else ""
            ),
            "own_transfer_marks": user.own_transfer_marks,
            "final_spending": final.get("spending", ""),
            "final_remaining": final.get("remaining", ""),
            "final_transfers_excluded": final.get("own_transfer_count", ""),
            "category_opens": user.category_opens,
            "learn_card_opens": user.learn_card_opens,
            "learn_video_plays": user.learn_video_plays,
        }


class Command(BaseCommand):
    help = "Per-account pilot counts from analytics events (CSV with --csv)."

    def add_arguments(self, parser):
        parser.add_argument(
            "--csv", action="store_true", help="Print CSV instead of a table."
        )

    def handle(self, *args, **options):
        rows = list(pilot_rows())
        if options["csv"]:
            writer = csv.DictWriter(self.stdout, fieldnames=FIELDS)
            writer.writeheader()
            writer.writerows(rows)
            return
        if not rows:
            self.stdout.write(
                "No pilot accounts. Create them with: manage.py seed_pilot"
            )
            return
        widths = {f: max(len(f), *(len(str(r[f])) for r in rows)) for f in FIELDS}
        self.stdout.write("  ".join(f.ljust(widths[f]) for f in FIELDS))
        for r in rows:
            self.stdout.write("  ".join(str(r[f]).ljust(widths[f]) for f in FIELDS))
        done = sum(1 for r in rows if r["review_completed_events"])
        self.stdout.write(
            self.style.SUCCESS(
                f"{done} of {len(rows)} account(s) reached a completed overview. "
                "Combine with the observation sheet to count independent completions."
            )
        )
