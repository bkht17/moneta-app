"""A10-P06 to P08: profile name, email change and password change."""

import re
import time
from unittest import mock

import pytest
from django.core import mail
from rest_framework.test import APIClient

from users.models import User

PASSWORD = "a-long-test-pass-42"


@pytest.fixture
def user(db):
    return User.objects.create_user(
        "student@example.test", PASSWORD, full_name="Demo Student"
    )


@pytest.fixture
def client(user):
    api = APIClient()
    api.force_authenticate(user)
    return api


def token_from_mail():
    body = mail.outbox[-1].body
    return re.search(r"token=(\S+)", body).group(1)


def confirm(token):
    return APIClient().post(
        "/api/auth/me/email/confirm/", {"token": token}, format="json"
    )


# --- P06: profile name ------------------------------------------------------------


class TestProfileName:
    def test_name_is_saved_trimmed(self, client, user):
        response = client.patch(
            "/api/auth/me/", {"full_name": "  Aruzhan   Sadykova "}, format="json"
        )
        assert response.status_code == 200
        user.refresh_from_db()
        assert user.full_name == "Aruzhan Sadykova"

    @pytest.mark.parametrize("name", ["", "   ", "x" * 151])
    def test_empty_or_long_name_is_rejected(self, client, user, name):
        response = client.patch("/api/auth/me/", {"full_name": name}, format="json")
        assert response.status_code == 400
        user.refresh_from_db()
        assert user.full_name == "Demo Student"

    def test_email_cannot_be_changed_through_patch(self, client, user):
        client.patch("/api/auth/me/", {"email": "new@example.test"}, format="json")
        user.refresh_from_db()
        assert user.email == "student@example.test"


# --- P07: email change ------------------------------------------------------------


class TestEmailChange:
    def request(self, client, new_email="new@example.test", password=PASSWORD):
        return client.post(
            "/api/auth/me/email/",
            {"new_email": new_email, "password": password},
            format="json",
        )

    def test_email_changes_only_after_confirmation(self, client, user):
        response = self.request(client)

        assert response.status_code == 202
        assert mail.outbox[-1].to == ["new@example.test"]
        user.refresh_from_db()
        assert user.email == "student@example.test"
        assert user.pending_email == "new@example.test"

        confirmed = confirm(token_from_mail())

        assert confirmed.status_code == 200
        user.refresh_from_db()
        assert user.email == "new@example.test"
        assert user.pending_email == ""
        assert user.check_password(PASSWORD)

    def test_wrong_password_is_rejected(self, client, user):
        response = self.request(client, password="not-my-password")
        assert response.status_code == 400
        assert "password" in response.json()
        assert mail.outbox == []
        user.refresh_from_db()
        assert user.pending_email == ""

    def test_email_of_another_account_is_rejected(self, client, db):
        User.objects.create_user("taken@example.test", "another-pass-77")
        response = self.request(client, new_email="Taken@Example.test")
        assert response.status_code == 400
        assert "new_email" in response.json()

    def test_expired_link_is_rejected(self, client, user):
        day_ago = time.time() - 25 * 60 * 60
        with mock.patch("django.core.signing.time.time", return_value=day_ago):
            self.request(client)

        response = confirm(token_from_mail())

        assert response.status_code == 400
        assert response.json()["errors"][0]["code"] == "token_expired"
        user.refresh_from_db()
        assert user.email == "student@example.test"

    def test_tampered_link_is_rejected(self, client):
        self.request(client)
        response = confirm(token_from_mail() + "x")
        assert response.json()["errors"][0]["code"] == "token_invalid"

    def test_only_the_latest_request_can_be_confirmed(self, client, user):
        self.request(client, new_email="first@example.test")
        first = token_from_mail()
        self.request(client, new_email="second@example.test")

        assert confirm(first).status_code == 400
        assert confirm(token_from_mail()).status_code == 200
        user.refresh_from_db()
        assert user.email == "second@example.test"

    def test_address_taken_before_confirmation_is_rejected(self, client, user):
        self.request(client)
        User.objects.create_user("new@example.test", "another-pass-77")

        response = confirm(token_from_mail())

        assert response.json()["errors"][0]["code"] == "email_taken"


# --- P08: password change ---------------------------------------------------------


class TestPasswordChange:
    def change(self, client, current=PASSWORD, new="a-brand-new-pass-77"):
        return client.post(
            "/api/auth/me/password/",
            {"current_password": current, "new_password": new},
            format="json",
        )

    def test_password_changes_and_new_tokens_are_returned(self, client, user):
        response = self.change(client)

        assert response.status_code == 200
        assert {"access", "refresh"} <= set(response.json())
        user.refresh_from_db()
        assert user.check_password("a-brand-new-pass-77")
        login = APIClient().post(
            "/api/auth/login/",
            {"email": user.email, "password": "a-brand-new-pass-77"},
            format="json",
        )
        assert login.status_code == 200

    def test_wrong_current_password_is_rejected(self, client, user):
        response = self.change(client, current="not-my-password")
        assert response.status_code == 400
        assert "current_password" in response.json()
        user.refresh_from_db()
        assert user.check_password(PASSWORD)

    @pytest.mark.parametrize("weak", ["short", "password123", PASSWORD])
    def test_weak_or_same_password_is_rejected(self, client, user, weak):
        response = self.change(client, new=weak)
        assert response.status_code == 400
        assert "new_password" in response.json()
        user.refresh_from_db()
        assert user.check_password(PASSWORD)
