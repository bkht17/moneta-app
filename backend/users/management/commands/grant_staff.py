"""Give admin rights to the accounts listed in an environment variable.

Runs on every deploy, so production admins can be set from Vercel without a
shell on the database. Only grants rights; removing an email does not revoke.
"""

import os

from django.core.management.base import BaseCommand

from users.models import User


class Command(BaseCommand):
    help = "Make the accounts in STAFF_EMAILS (comma-separated) staff and superusers."

    def add_arguments(self, parser):
        parser.add_argument("--emails-env", default="STAFF_EMAILS")

    def handle(self, *args, **options):
        raw = os.getenv(options["emails_env"], "")
        emails = {e.strip().lower() for e in raw.split(",") if e.strip()}
        if not emails:
            self.stdout.write("No staff emails set; nothing to do.")
            return
        for email in sorted(emails):
            updated = User.objects.filter(email__iexact=email).update(
                is_staff=True, is_superuser=True
            )
            status = "granted" if updated else "no such account"
            self.stdout.write(f"{email}: {status}.")
