"""A7 NFR2: the timing command runs end to end and leaves nothing behind."""

from io import StringIO

import pytest
from django.core.management import call_command

from users.models import User


@pytest.mark.django_db
def test_two_trials_meet_the_target_and_roll_back(monkeypatch, tmp_path):
    # samples/ is not in git: point the command at an empty folder so it builds the
    # statements itself, as it does in CI.
    pytest.importorskip("reportlab")
    from ledger.management.commands import measure_processing
    from ledger.samples import find_font

    if not find_font():
        pytest.skip("No Cyrillic font available to build the sample PDFs")
    monkeypatch.setattr(measure_processing, "SAMPLES", tmp_path)
    out = StringIO()
    call_command("measure_processing", "--trials", "2", stdout=out)
    text = out.getvalue()
    assert "16 bank rows" in text
    assert "NFR2 met: 2 of 2 trials within 60 s" in text
    assert not User.objects.filter(email="nfr2-trial@moneta.test").exists()
