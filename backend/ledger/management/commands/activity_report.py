"""DAU/MAU per day as a table or CSV, for slides or a Google Sheets / Looker Studio chart.

manage.py activity_report --days 30
manage.py activity_report --days 60 --csv activity.csv
"""

import csv

from django.core.management.base import BaseCommand

from ledger.services import activity

COLUMNS = ("day", "dau_app", "dau_demo", "dau", "mau_app", "mau", "signups")


class Command(BaseCommand):
    help = "Print DAU, MAU and sign-ups per day (app visits and demo activity apart)."

    def add_arguments(self, parser):
        parser.add_argument("--days", type=int, default=30)
        parser.add_argument("--csv", help="Write CSV to this file ('-' for stdout).")

    def handle(self, *args, **options):
        rows = activity.series(max(1, options["days"]))
        if options["csv"]:
            out = (
                self.stdout
                if options["csv"] == "-"
                else open(options["csv"], "w", newline="", encoding="utf-8")
            )
            writer = csv.DictWriter(out, fieldnames=COLUMNS)
            writer.writeheader()
            writer.writerows(rows)
            if out is not self.stdout:
                out.close()
                self.stdout.write(f"Wrote {len(rows)} days to {options['csv']}.")
            return

        self.stdout.write("  ".join(f"{c:>10}" for c in COLUMNS))
        for row in rows:
            self.stdout.write("  ".join(f"{row[c]!s:>10}" for c in COLUMNS))
        last = rows[-1]
        share = last["dau"] / last["mau"] if last["mau"] else 0
        self.stdout.write(
            f"Today: DAU {last['dau']} ({last['dau_app']} app, {last['dau_demo']} demo "
            f"only) · MAU {last['mau']} ({last['mau_app']} app) · DAU/MAU {share:.0%}"
        )
        self.stdout.write(
            "dau_demo counts students active that day only through generated demo "
            "purchases (DAILY_ACTIVITY_EMAILS, SEED_ACTIVITY_EMAILS)."
        )
