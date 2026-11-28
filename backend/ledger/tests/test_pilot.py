"""A11-T06/T08: pilot accounts and the per-account pilot report."""

from io import StringIO

import pytest
from django.core.management import call_command
from rest_framework.test import APIClient

from ledger.management.commands.seed_pilot import PILOT_DOMAIN
from ledger.models import BankAccount
from ledger.parsers import parse_lines
from ledger.samples import kaspi_lines
from ledger.services.ingest import import_statement
from users.models import User


def run(*args):
    out = StringIO()
    call_command(*args, stdout=out)
    return out.getvalue()


@pytest.mark.django_db
class TestSeedPilot:
    def test_creates_empty_accounts_with_printed_passwords(self):
        output = run("seed_pilot", "--count", "3")

        users = User.objects.filter(email__endswith=PILOT_DOMAIN)
        assert sorted(u.email for u in users) == [
            "p01@pilot.moneta.test",
            "p02@pilot.moneta.test",
            "p03@pilot.moneta.test",
        ]
        assert not BankAccount.objects.filter(user__in=users).exists()
        line = next(ln for ln in output.splitlines() if ln.startswith("p01@"))
        password = line.split()[-1]
        login = APIClient().post(
            "/api/auth/login/",
            {"email": "p01@pilot.moneta.test", "password": password},
            format="json",
        )
        assert login.status_code == 200

    def test_rerun_keeps_accounts_and_reset_removes_their_data(self):
        run("seed_pilot", "--count", "2", "--password", "pilot-pass-2026")
        user = User.objects.get(email="p01@pilot.moneta.test")
        BankAccount.objects.create(user=user, bank="kaspi", label="Kaspi Gold")

        assert "(exists, unchanged)" in run("seed_pilot", "--count", "2")
        assert BankAccount.objects.filter(user=user).exists()

        run("seed_pilot", "--count", "2", "--reset", "--password", "pilot-pass-2026")
        assert not BankAccount.objects.exists()
        assert User.objects.filter(email__endswith=PILOT_DOMAIN).count() == 2

    def test_demo_and_real_users_are_untouched_by_reset(self, user):
        run("seed_pilot", "--count", "1", "--reset", "--password", "pilot-pass-2026")
        assert User.objects.filter(pk=user.pk).exists()


@pytest.mark.django_db
class TestPilotReport:
    def complete_review(self, api, email):
        user = User.objects.get(email=email)
        api.force_authenticate(user)
        kaspi = BankAccount.objects.create(user=user, bank="kaspi", label="Kaspi Gold")
        review_id = api.post(
            "/api/reviews/",
            {"month": "2026-10-01", "budget_kzt": 100000, "accounts": [str(kaspi.id)]},
            format="json",
        ).json()["id"]
        from ledger.models import Review

        review = Review.objects.get(pk=review_id)
        import_statement(kaspi, parse_lines(kaspi_lines()), "kaspi.pdf", review)
        api.post(
            f"/api/reviews/{review_id}/submit/", {"cash_kzt": "8000"}, format="json"
        )
        for flag in api.get(f"/api/reviews/{review_id}/flags/").json():
            api.post(
                f"/api/flags/{flag['id']}/resolve/",
                {"resolution": "keep_both"},
                format="json",
            )
        # As in the app: the overview opens first, then the student presses Mine.
        overview = api.get(f"/api/reviews/{review_id}/overview/").json()
        transfer = next(
            t
            for t in overview["transactions"]
            if t["own_transfer_toggle"] == "mark" and t["amount"] < 0
        )
        api.post(
            f"/api/transactions/{transfer['id']}/own-transfer/",
            {"own": True},
            format="json",
        )
        api.get(f"/api/reviews/{review_id}/overview/")
        api.post(
            "/api/events/",
            {
                "name": "category_detail_opened",
                "review": review_id,
                "properties": {"category": "Cafés"},
            },
            format="json",
        )
        api.post(
            "/api/events/",
            {"name": "learn_video_played", "properties": {"video": "latte-effect"}},
            format="json",
        )

    def test_counts_one_completed_review_per_account(self):
        run("seed_pilot", "--count", "2", "--password", "pilot-pass-2026")
        self.complete_review(APIClient(), "p01@pilot.moneta.test")

        output = run("pilot_report", "--csv")

        lines = output.strip().splitlines()
        assert lines[0].startswith("email,completed_reviews,review_completed_events")
        p01 = dict(zip(lines[0].split(","), lines[1].split(",")))
        assert p01["email"] == "p01@pilot.moneta.test"
        assert p01["completed_reviews"] == "1"
        assert p01["review_completed_events"] == "1"
        # D-05: the event keeps the first-open totals; the final columns show C1.
        assert p01["first_open_spending"] == "43000.00"
        assert p01["own_transfer_marks"] == "1"
        assert p01["final_spending"] == "23000.00"
        assert p01["final_remaining"] == "77000.00"
        assert p01["final_transfers_excluded"] == "1"
        assert p01["category_opens"] == "1"
        assert p01["learn_video_plays"] == "1"
        p02 = dict(zip(lines[0].split(","), lines[2].split(",")))
        assert p02["review_completed_events"] == "0"
        assert "1 of 2 account(s) reached a completed overview" in run("pilot_report")
