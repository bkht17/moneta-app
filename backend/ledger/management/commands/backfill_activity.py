"""Fill activity_days from what the database already holds (sign-ups, analytics
events, uploads and generated demo purchases). Safe to re-run: existing days stay."""

from django.core.management.base import BaseCommand

from ledger.services import activity


class Command(BaseCommand):
    help = "Rebuild past active days for DAU/MAU from existing data."

    def handle(self, *args, **options):
        added = activity.backfill()
        self.stdout.write(f"{added} active day(s) added.")
