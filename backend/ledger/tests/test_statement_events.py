"""A13 KR1.2: every statement upload attempt is recorded, without its content."""

import pytest
from django.core.files.uploadedfile import SimpleUploadedFile

from ledger.models import AnalyticsEvent
from ledger.samples import find_font, halyk_lines, kaspi_lines, write_pdf


def sample_pdf(lines, path):
    """A sample statement PDF; samples/ is not in git, so it is built here."""
    pytest.importorskip("reportlab")
    if not find_font():
        pytest.skip("No Cyrillic font available to build the sample PDF")
    write_pdf(lines(), path)
    return path.read_bytes()


def upload(client, review, account, name, data):
    return client.post(
        f"/api/reviews/{review.id}/statements/",
        {"account": str(account.id), "file": SimpleUploadedFile(name, data)},
        format="multipart",
    )


def test_a_read_statement_records_statement_imported(
    client, review, accounts, tmp_path
):
    data = sample_pdf(kaspi_lines, tmp_path / "kaspi.pdf")
    assert upload(client, review, accounts[0], "kaspi.pdf", data).status_code == 201

    event = AnalyticsEvent.objects.get(name="statement_imported")
    assert event.review == review
    assert event.properties["bank"] == "kaspi"
    assert event.properties["rows"] == 8
    assert set(event.properties) == {"bank", "layout", "rows", "ms"}


def test_a_rejected_file_records_its_error_code_only(client, review, accounts):
    response = upload(client, review, accounts[0], "notes.pdf", b"not a pdf at all")
    assert response.status_code == 400

    event = AnalyticsEvent.objects.get(name="statement_rejected")
    assert event.properties == {"bank": "kaspi", "code": "not_pdf"}
    assert not AnalyticsEvent.objects.filter(name="statement_imported").exists()


def test_a_statement_for_the_wrong_bank_is_counted_as_rejected(
    client, review, accounts, tmp_path
):
    data = sample_pdf(halyk_lines, tmp_path / "halyk.pdf")
    assert upload(client, review, accounts[0], "halyk.pdf", data).status_code == 400
    event = AnalyticsEvent.objects.get(name="statement_rejected")
    assert event.properties["code"] == "account_mismatch"
