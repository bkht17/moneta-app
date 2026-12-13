"""A13 L6: the SMTP check command sends one message through the configured backend."""

from io import StringIO

from django.core import mail
from django.core.management import call_command


def test_sends_one_message(settings):
    settings.EMAIL_BACKEND = "django.core.mail.backends.locmem.EmailBackend"
    out = StringIO()
    call_command("send_test_email", "someone@example.test", stdout=out)
    assert len(mail.outbox) == 1
    assert mail.outbox[0].to == ["someone@example.test"]
    assert "Sent to someone@example.test." in out.getvalue()
