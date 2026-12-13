"""A13 LA-01/L6: check that e-mail really leaves the server after SMTP is set up."""

from django.conf import settings
from django.core.mail import send_mail
from django.core.management.base import BaseCommand, CommandError

CONSOLE = "django.core.mail.backends.console.EmailBackend"


class Command(BaseCommand):
    help = "Send one test e-mail through the configured backend (EMAIL_* variables)."

    def add_arguments(self, parser):
        parser.add_argument("to", help="Address to send the test message to")

    def handle(self, *args, **options):
        if settings.EMAIL_BACKEND == CONSOLE:
            self.stdout.write(
                self.style.WARNING(
                    "EMAIL_BACKEND is the console backend: the message is printed "
                    "here, not sent. Set EMAIL_BACKEND to "
                    "django.core.mail.backends.smtp.EmailBackend and the EMAIL_* "
                    "variables to send real mail."
                )
            )
        try:
            send_mail(
                "MONETA test e-mail",
                "E-mail from MONETA works. Confirmation links will arrive like this.",
                settings.DEFAULT_FROM_EMAIL,
                [options["to"]],
            )
        except Exception as exc:  # noqa: BLE001 - report any SMTP failure plainly
            raise CommandError(f"Sending failed: {exc}") from exc
        self.stdout.write(self.style.SUCCESS(f"Sent to {options['to']}."))
