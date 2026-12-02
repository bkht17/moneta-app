"""A10-P07: change the login email only after the new address is confirmed.

The request stores the new address as pending and mails a signed link to it. The
link is valid for 24 hours and only for the latest pending address; until it is
opened, the student keeps logging in with the old email.
"""

from datetime import timedelta

from django.conf import settings
from django.core import signing
from django.core.mail import send_mail

from moneta_backend.i18n import tr

from .models import User

SALT = "moneta.users.email-change"
MAX_AGE = timedelta(hours=24)


class EmailChangeError(ValueError):
    def __init__(self, message, code):
        super().__init__(message)
        self.code = code


def request_change(user, new_email):
    user.pending_email = new_email
    user.save(update_fields=["pending_email"])
    token = signing.dumps({"user": str(user.id), "email": new_email}, salt=SALT)
    link = f"{settings.FRONTEND_URL}/settings/confirm-email?token={token}"
    send_mail(
        subject=tr("Confirm your new MONETA email"),
        message=tr(
            "Someone asked to use this address to log in to MONETA.\n\nOpen this link "
            "within 24 hours to confirm it:\n{link}\n\nIf it wasn't you, ignore this "
            "email. Nothing changes until the link is opened.",
            link=link,
        ),
        from_email=settings.DEFAULT_FROM_EMAIL,
        recipient_list=[new_email],
    )
    return token


def confirm_change(token):
    try:
        data = signing.loads(token, salt=SALT, max_age=MAX_AGE)
    except signing.SignatureExpired:
        raise EmailChangeError(
            tr("This link has expired. Ask for a new one in Settings."),
            "token_expired",
        )
    except signing.BadSignature:
        raise EmailChangeError(
            tr("This link is not valid. Copy the whole link from the email."),
            "token_invalid",
        )
    user = User.objects.filter(pk=data.get("user")).first()
    if user is None or user.pending_email != data.get("email"):
        raise EmailChangeError(
            tr("This link is no longer valid. Use the link from your latest request."),
            "token_invalid",
        )
    if User.objects.filter(email=user.pending_email).exclude(pk=user.pk).exists():
        raise EmailChangeError(
            tr("An account with this email already exists."), "email_taken"
        )
    user.email = user.pending_email
    user.pending_email = ""
    user.save(update_fields=["email", "pending_email"])
    return user
