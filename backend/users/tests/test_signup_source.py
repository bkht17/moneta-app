"""A13 LA-01/L5: the sign-up source tag from the shared link."""

import pytest
from rest_framework.test import APIClient

from users.models import User
from users.serializers import clean_source

pytestmark = pytest.mark.django_db


def register(**extra):
    body = {"email": "new@example.test", "password": "a-long-test-pass-42", **extra}
    return APIClient().post("/api/auth/register/", body, format="json")


def test_source_from_the_link_is_stored():
    assert register(source="kbtu-chat").status_code == 201
    assert User.objects.get(email="new@example.test").signup_source == "kbtu-chat"


def test_sign_up_without_a_tag_has_an_empty_source():
    assert register().status_code == 201
    assert User.objects.get(email="new@example.test").signup_source == ""


def test_a_malformed_tag_is_cleaned_and_never_blocks_sign_up():
    response = register(source="  KBTU Chat!!/<script>  " + "x" * 80)
    assert response.status_code == 201
    source = User.objects.get(email="new@example.test").signup_source
    assert source.startswith("kbtu-chat-script")
    assert len(source) <= 40


@pytest.mark.parametrize(
    "raw, clean",
    [("Course_2", "course_2"), ("", ""), ("!!!", ""), ("tg.friends", "tg-friends")],
)
def test_clean_source(raw, clean):
    assert clean_source(raw) == clean
