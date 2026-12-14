"""Token-protected aggregate export for Google Sheets."""

import csv
import os
import secrets
from datetime import datetime, time, timedelta

from django.db.models import Count, Min
from django.db.models.functions import TruncDate
from django.http import HttpResponse, HttpResponseForbidden, HttpResponseNotFound
from django.utils import timezone
from django.views.decorators.http import require_safe

from .models import ActivityDay, AnalyticsEvent
from .services import activity

MAX_DAYS = 730
EVENT_COLUMNS = {
    AnalyticsEvent.Name.LEARN_VIDEO_PLAYED: "video_plays",
    AnalyticsEvent.Name.LEARN_CARD_OPENED: "learning_card_opens",
    AnalyticsEvent.Name.STATEMENT_IMPORTED: "statement_uploads_succeeded",
    AnalyticsEvent.Name.STATEMENT_REJECTED: "statement_uploads_rejected",
    AnalyticsEvent.Name.REVIEW_COMPLETED: "reviews_completed",
    AnalyticsEvent.Name.CATEGORY_DETAIL_OPENED: "category_detail_opens",
    AnalyticsEvent.Name.NEWS_OPENED: "news_opens",
}

# Events add_daily_activity invents for demo accounts, in their own columns.
DEMO_COLUMNS = {name: f"demo_{column}" for name, column in EVENT_COLUMNS.items()}


def _midnight(day):
    return timezone.make_aware(datetime.combine(day, time.min))


def _daily_event_counts(events, start):
    grouped = (
        events.filter(created_at__gte=_midnight(start))
        .annotate(day=TruncDate("created_at", tzinfo=timezone.get_current_timezone()))
        .values("day", "name", "generated")
        .annotate(total=Count("pk"))
        .order_by()
    )
    by_day = {}
    for item in grouped:
        counts = by_day.setdefault(item["day"].isoformat(), {})
        columns = DEMO_COLUMNS if item["generated"] else EVENT_COLUMNS
        counts[columns[item["name"]]] = item["total"]
    return by_day


def _export_days(raw_days, end, events):
    if raw_days is not None:
        try:
            return min(max(int(raw_days), 1), MAX_DAYS)
        except ValueError:
            pass
    first = ActivityDay.objects.filter(day__lte=end).aggregate(first=Min("day"))[
        "first"
    ]
    first_event = events.aggregate(first=Min("created_at"))["first"]
    if first_event:
        event_day = timezone.localtime(first_event).date()
        first = min(first, event_day) if first else event_day
    return min((end - first).days + 1, MAX_DAYS) if first else 0


@require_safe
def activity_csv(request):
    secret = os.getenv("ACTIVITY_CSV_TOKEN", "")
    if not secret:
        return HttpResponseNotFound(headers={"Cache-Control": "no-store"})

    token = request.GET.get("token", "")
    if not secrets.compare_digest(token.encode("utf-8"), secret.encode("utf-8")):
        return HttpResponseForbidden(headers={"Cache-Control": "no-store"})

    end = timezone.localdate()
    events = AnalyticsEvent.objects.filter(
        name__in=EVENT_COLUMNS,
        user__in=activity.measured_users(),
        created_at__lt=_midnight(end + timedelta(days=1)),
    )
    days = _export_days(request.GET.get("days"), end, events)
    response = HttpResponse(
        content_type="text/csv; charset=utf-8",
        headers={"Cache-Control": "private, max-age=3600"},
    )
    writer = csv.DictWriter(
        response,
        fieldnames=(
            *activity.CSV_COLUMNS,
            *EVENT_COLUMNS.values(),
            *DEMO_COLUMNS.values(),
        ),
    )
    writer.writeheader()
    if days:
        counts = _daily_event_counts(events, end - timedelta(days=days - 1))
        zero_counts = dict.fromkeys(
            (*EVENT_COLUMNS.values(), *DEMO_COLUMNS.values()), 0
        )
        for row in activity.series(days=days, end=end):
            writer.writerow({**row, **zero_counts, **counts.get(row["day"], {})})
    return response
