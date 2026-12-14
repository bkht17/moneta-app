"""Password reset by email: the student asks for a link, opens it, sets a new password.

The link carries Django's standard one-time token. The token depends on the current
password hash, so it stops working as soon as the password changes, and it expires
after PASSWORD_RESET_TIMEOUT seconds. The request answer is the same whether or not
the address has an account, so the form cannot be used to find students' emails.
"""

from django.conf import settings
from django.contrib.auth import password_validation
from django.contrib.auth.tokens import default_token_generator
from django.core.exceptions import ValidationError
from django.core.mail import send_mail
from django.utils.encoding import force_bytes, force_str
from django.utils.http import urlsafe_base64_decode, urlsafe_base64_encode

from moneta_backend.i18n import tr

from .models import User


class PasswordResetError(ValueError):
    def __init__(self, message, code):
        super().__init__(message)
        self.code = code


def request_reset(email):
    """Mail a reset link to an active account with this email, if there is one."""
    user = User.objects.filter(email=email.strip().lower(), is_active=True).first()
    if user is None:
        return
    uid = urlsafe_base64_encode(force_bytes(user.pk))
    token = default_token_generator.make_token(user)
    link = f"{settings.FRONTEND_URL}/reset-password?uid={uid}&token={token}"
    send_mail(
        subject=tr("Reset your MONETA password"),
        message=tr(
            "Someone asked to reset the password of this MONETA account.\n\nOpen this "
            "link within {minutes} minutes to choose a new password:\n{link}\n\nIf it "
            "wasn't you, ignore this email. Your password stays the same.",
            minutes=settings.PASSWORD_RESET_TIMEOUT // 60,
            link=link,
        ),
        from_email=settings.DEFAULT_FROM_EMAIL,
        recipient_list=[user.email],
    )


def confirm_reset(uid, token, new_password):
    """Set the new password if the link is valid. Raises PasswordResetError otherwise."""
    try:
        user = User.objects.get(pk=force_str(urlsafe_base64_decode(uid)))
    except (TypeError, ValueError, OverflowError, User.DoesNotExist):
        user = None
    if user is None or not default_token_generator.check_token(user, token):
        raise PasswordResetError(
            tr("This link is not valid or has expired. Ask for a new one."),
            "token_invalid",
        )
    try:
        password_validation.validate_password(new_password, user)
    except ValidationError as exc:
        raise PasswordResetError(" ".join(exc.messages), "password_invalid")
    user.set_password(new_password)
    user.save(update_fields=["password"])
    return user
