"""Refresh tokens whose user no longer exists answer 401, not 500."""

import pytest
from rest_framework.test import APIClient

from users.models import User
from users.serializers import tokens_for


@pytest.fixture
def user(db):
    return User.objects.create_user("student@example.test", "a-long-test-pass-42")


def refresh(token):
    return APIClient().post("/api/auth/refresh/", {"refresh": token}, format="json")


@pytest.mark.django_db
class TestTokenRefresh:
    def test_refresh_returns_new_tokens(self, user):
        response = refresh(tokens_for(user)["refresh"])

        assert response.status_code == 200
        assert {"access", "refresh"} <= set(response.json())

    def test_refresh_for_deleted_user_is_401(self, user):
        tokens = tokens_for(user)
        user.delete()

        response = refresh(tokens["refresh"])

        assert response.status_code == 401
        assert response.json() == {"detail": "User not found", "code": "user_not_found"}
        # Same body as any other endpoint called with that user's access token.
        api = APIClient()
        api.credentials(HTTP_AUTHORIZATION=f"Bearer {tokens['access']}")
        me = api.get("/api/auth/me/")
        assert me.status_code == 401
        assert me.json() == response.json()

    def test_refresh_for_inactive_user_is_401(self, user):
        token = tokens_for(user)["refresh"]
        user.is_active = False
        user.save()

        response = refresh(token)

        assert response.status_code == 401
        assert "detail" in response.json()
