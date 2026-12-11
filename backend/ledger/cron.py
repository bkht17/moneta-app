"""Internal, secret-protected endpoint for the daily-activity schedule.

Vercel Schedules (a `path` target) POSTs here once a day. It is public by
design, so every request must carry `Authorization: Bearer <CRON_SECRET>`.
It runs the add_daily_activity command for the DAILY_ACTIVITY_EMAILS accounts.
"""

import hmac
import os
from io import StringIO

from django.core.management import call_command
from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView


class DailyActivityCronView(APIView):
    # No session auth, so no CSRF; the shared secret is the only gate.
    authentication_classes = []
    permission_classes = [AllowAny]

    def post(self, request):
        secret = os.environ.get("CRON_SECRET", "")
        header = request.headers.get("Authorization", "")
        expected = f"Bearer {secret}"
        if not secret or not hmac.compare_digest(header, expected):
            return Response(
                {"detail": "Unauthorized."}, status=status.HTTP_401_UNAUTHORIZED
            )

        out = StringIO()
        call_command(
            "add_daily_activity",
            "--emails-env",
            "DAILY_ACTIVITY_EMAILS",
            "--skip-if-empty",
            stdout=out,
            stderr=out,
        )
        lines = [line for line in out.getvalue().splitlines() if line.strip()]
        return Response({"ran": "add_daily_activity", "output": lines})
