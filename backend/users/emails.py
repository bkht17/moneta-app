"""Branded account emails: one short message, one button, a plain-text copy.

Every account email has the same shape (a heading, one line on what the button
does, the button, a line for people who didn't ask), so it is built here once. The
plain-text part carries the same words and the link, for mail apps without HTML.
"""

from django.conf import settings
from django.core.mail import EmailMultiAlternatives
from django.template.loader import render_to_string
from django.utils import translation

from moneta_backend.i18n import tr


def send_action_email(*, to, subject, heading, intro, cta_label, cta_url, note):
    context = {
        "lang": translation.get_language() or settings.LANGUAGE_CODE,
        "heading": heading,
        "intro": intro,
        "cta_label": cta_label,
        "cta_url": cta_url,
        "note": note,
        "fallback": tr("If the button doesn't work, copy this link into your browser:"),
        "footer": tr("You get this email because of an action in your MONETA account."),
    }
    text = f"{heading}\n\n{intro}\n\n{cta_label}: {cta_url}\n\n{note}\n"
    message = EmailMultiAlternatives(
        subject=subject,
        body=text,
        from_email=settings.DEFAULT_FROM_EMAIL,
        to=[to],
    )
    message.attach_alternative(
        render_to_string("users/emails/action.html", context), "text/html"
    )
    message.send()
