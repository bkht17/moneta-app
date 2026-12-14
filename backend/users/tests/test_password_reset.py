"""Password reset by email: the link is sent once, works once, and the answer never
reveals whether an account exists."""

import re

import pytest
from django.core import mail
from rest_framework.test import APIClient

from users.models import User

OLD = "old-long-test-pass-42"
NEW = "new-long-test-pass-43"


@pytest.fixture
def user(db):
    return User.objects.create_user("student@example.test", OLD, full_name="Student")


def request_reset(email):
    return APIClient().post(
        "/api/auth/password-reset/", {"email": email}, format="json"
    )


def link_parts():
    body = mail.outbox[-1].body
    match = re.search(r"uid=([^&\s]+)&token=(\S+)", body)
    return match.group(1), match.group(2)


def confirm(uid, token, password):
    return APIClient().post(
        "/api/auth/password-reset/confirm/",
        {"uid": uid, "token": token, "new_password": password},
        format="json",
    )


def test_known_email_gets_a_link(user):
    response = request_reset(user.email)
    assert response.status_code == 202
    assert len(mail.outbox) == 1
    assert mail.outbox[0].to == [user.email]
    uid, token = link_parts()
    assert uid and token


def test_unknown_email_gets_the_same_answer_and_no_mail(db):
    response = request_reset("nobody@example.test")
    assert response.status_code == 202
    assert response.data == request_reset("nobody@example.test").data
    assert mail.outbox == []


def test_inactive_account_gets_no_mail(user):
    user.is_active = False
    user.save(update_fields=["is_active"])
    assert request_reset(user.email).status_code == 202
    assert mail.outbox == []


def test_email_match_ignores_case(user):
    request_reset("STUDENT@Example.test")
    assert len(mail.outbox) == 1


def test_valid_link_sets_the_new_password_once(user):
    request_reset(user.email)
    uid, token = link_parts()

    response = confirm(uid, token, NEW)
    assert response.status_code == 200
    user.refresh_from_db()
    assert user.check_password(NEW)
    assert not user.check_password(OLD)

    # The same link cannot be used twice: the password hash has changed.
    again = confirm(uid, token, "another-long-pass-44")
    assert again.status_code == 400
    assert again.data["errors"][0]["code"] == "token_invalid"


def test_tampered_token_is_rejected(user):
    request_reset(user.email)
    uid, token = link_parts()
    response = confirm(uid, token[:-2] + "xx", NEW)
    assert response.status_code == 400
    user.refresh_from_db()
    assert user.check_password(OLD)


def test_garbage_uid_is_rejected_without_crashing(db):
    response = confirm("not-base64!!", "whatever", NEW)
    assert response.status_code == 400
    assert response.data["errors"][0]["code"] == "token_invalid"


def test_weak_password_is_rejected_and_link_stays_usable(user):
    request_reset(user.email)
    uid, token = link_parts()
    weak = confirm(uid, token, "123")
    assert weak.status_code == 400
    assert weak.data["errors"][0]["code"] == "password_invalid"

    assert confirm(uid, token, NEW).status_code == 200


def test_reset_keeps_other_profile_data(user):
    request_reset(user.email)
    uid, token = link_parts()
    confirm(uid, token, NEW)
    user.refresh_from_db()
    assert user.email == "student@example.test"
    assert user.full_name == "Student"


def test_email_has_a_branded_html_part_with_the_same_link(user):
    request_reset(user.email)
    message = mail.outbox[-1]
    html, mimetype = message.alternatives[0]
    assert mimetype == "text/html"
    uid, token = link_parts()
    assert f"uid={uid}&amp;token={token}" in html
    assert "MONETA" in html


def test_email_follows_the_request_language(user):
    APIClient().post(
        "/api/auth/password-reset/",
        {"email": user.email},
        format="json",
        HTTP_ACCEPT_LANGUAGE="ru",
    )
    message = mail.outbox[-1]
    assert message.subject == "Сброс пароля MONETA"
    assert 'lang="ru"' in message.alternatives[0][0]
