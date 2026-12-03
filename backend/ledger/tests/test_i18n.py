"""Kazakh and Russian API messages: every translatable message has a translation,
and a request with `Accept-Language: kk` or `ru` gets them."""

import ast
import re
from datetime import date
from pathlib import Path

import pytest
from django.utils import translation
from rest_framework.test import APIClient

from ledger.parsers import UnsupportedLayout, parse_lines
from moneta_backend.i18n import KK, short_day, tr
from moneta_backend.i18n_ru import RU

BACKEND = Path(__file__).resolve().parents[2]
PLACEHOLDER = re.compile(r"{(\w+)}")
# Built at runtime, so the source scan can't read them as one string.
DYNAMIC_KEYS = {
    "Cash must be a number.",
    "Cash can't be negative.",
    "Later cash must be a number.",
    "Later cash can't be negative.",
}


def tr_messages():
    """Every string literal passed to tr() in the backend code."""
    found = set()
    for path in BACKEND.glob("**/*.py"):
        if ".venv" in path.parts or "tests" in path.parts:
            continue
        for node in ast.walk(ast.parse(path.read_text(), str(path))):
            if (
                isinstance(node, ast.Call)
                and getattr(node.func, "id", None) == "tr"
                and node.args
                and isinstance(node.args[0], ast.Constant)
            ):
                found.add(node.args[0].value)
    return found


@pytest.mark.parametrize("messages", [KK, RU], ids=["kk", "ru"])
def test_every_message_in_the_code_has_a_translation(messages):
    found = tr_messages()
    assert len(found) > 30
    missing = sorted((found | DYNAMIC_KEYS) - messages.keys())
    assert not missing


def test_kazakh_and_russian_cover_the_same_messages():
    assert KK.keys() == RU.keys()


@pytest.mark.parametrize("english", sorted(KK))
def test_translation_uses_the_same_placeholders(english):
    allowed = set(PLACEHOLDER.findall(english)) | {"count"}
    assert set(PLACEHOLDER.findall(KK[english])) <= allowed
    assert set(PLACEHOLDER.findall(RU[english])) <= allowed


def test_english_stays_the_default():
    with translation.override("en"):
        assert tr("Enter your name.") == "Enter your name."
        assert short_day(date(2026, 10, 5)) == "05 Oct"


def test_kazakh_message_and_date():
    with translation.override("kk"):
        assert tr("Enter your name.") == "Атыңызды енгізіңіз."
        assert short_day(date(2026, 10, 5)) == "5 қазан"
        assert tr("Choose a PDF statement up to {mb} MB.", mb=10) == (
            "Көлемі 10 МБ-қа дейінгі PDF үзінді көшірмені таңдаңыз."
        )


def test_russian_message_and_date():
    with translation.override("ru"):
        assert tr("Enter your name.") == "Введите имя."
        assert short_day(date(2026, 10, 5)) == "5 октября"


def test_parser_error_is_in_kazakh():
    with translation.override("kk"), pytest.raises(UnsupportedLayout) as exc:
        parse_lines(["Some random document", "nothing here"])
    assert "банк үзінді көшірмесіне ұқсамайды" in str(exc.value)


@pytest.mark.django_db
def test_login_error_follows_accept_language(user):
    api = APIClient()
    body = {"email": user.email, "password": "wrong-password"}
    english = api.post("/api/auth/login/", body, format="json")
    kazakh = api.post(
        "/api/auth/login/", body, format="json", HTTP_ACCEPT_LANGUAGE="kk"
    )
    assert english.status_code == kazakh.status_code == 401
    assert "No active account" in english.data["detail"]
    assert (
        kazakh.data["detail"]
        == KK["No active account found with the given credentials"]
    )


def test_coverage_error_is_in_kazakh(client, review):
    response = client.get(
        f"/api/reviews/{review.id}/coverage/", HTTP_ACCEPT_LANGUAGE="kk"
    )
    messages = [e["message"] for e in response.data["errors"]]
    assert "Kaspi Gold үшін 1 қазан күнінен бастап үзінді көшірме қосыңыз." in messages


def test_coverage_error_is_in_russian(client, review):
    response = client.get(
        f"/api/reviews/{review.id}/coverage/", HTTP_ACCEPT_LANGUAGE="ru"
    )
    messages = [e["message"] for e in response.data["errors"]]
    assert "Добавьте выписку Kaspi Gold с 1 октября." in messages


@pytest.mark.django_db
def test_login_error_in_russian(user):
    response = APIClient().post(
        "/api/auth/login/",
        {"email": user.email, "password": "wrong-password"},
        format="json",
        HTTP_ACCEPT_LANGUAGE="ru",
    )
    assert response.status_code == 401
    assert "No active account" not in response.data["detail"]
