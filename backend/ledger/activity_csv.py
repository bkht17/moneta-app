"""Token-protected aggregate export for Google Sheets."""

import csv
import os
import secrets

from django.db.models import Min
from django.http import HttpResponse, HttpResponseForbidden, HttpResponseNotFound
from django.utils import timezone
from django.views.decorators.http import require_safe

from .models import ActivityDay
from .services import activity

MAX_DAYS = 730


def _export_days(raw_days, end):
    if raw_days is not None:
        try:
            return min(max(int(raw_days), 1), MAX_DAYS)
        except ValueError:
            pass
    first = ActivityDay.objects.filter(day__lte=end).aggregate(first=Min("day"))[
        "first"
    ]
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
    days = _export_days(request.GET.get("days"), end)
    response = HttpResponse(
        content_type="text/csv; charset=utf-8",
        headers={"Cache-Control": "private, max-age=3600"},
    )
    writer = csv.DictWriter(response, fieldnames=activity.CSV_COLUMNS)
    writer.writeheader()
    if days:
        writer.writerows(activity.series(days=days, end=end))
    return response
