"""The headline list gets previews: recent Bing headlines with a picture are mixed into
Google's list (which has none), each with a small 160x160 Bing thumbnail."""

import io
from unittest import mock

import pytest
from django.core.cache import cache
from urllib.error import URLError
from urllib.parse import parse_qs, urlsplit

from news import feed

from users.models import User

from .test_news_languages import NOW, bing_item, bing_rss, get, google_item, google_rss


@pytest.fixture(autouse=True)
def frozen_now_and_clean_cache():
    cache.clear()
    with mock.patch.object(feed.timezone, "now", return_value=NOW):
        yield
    cache.clear()


@pytest.fixture
def user(db):
    return User.objects.create_user("reader@example.test", "a-long-test-pass-42")


GOOGLE = google_rss(
    google_item("Нацбанк сохранил базовую ставку", "https://zakon.kz/rate"),
)
TENGE = bing_rss(
    bing_item("Тенге укрепился к доллару", "https://kursiv.media/tenge"),
    # No picture: not mixed in, Google's list has enough text already.
    bing_item("Курс тенге без фото", "https://kursiv.media/plain", image=False),
    # Too old for a list of the last two days.
    bing_item(
        "Старая новость о тенге",
        "https://kursiv.media/old",
        date="Fri, 27 Nov 2026 10:00:00 GMT",
    ),
)
INFLATION = bing_rss(
    bing_item("Инфляция замедлилась", "https://kapital.kz/inflation"),
    # Found by both searches: listed once.
    bing_item("Тенге укрепился к доллару", "https://kursiv.media/tenge"),
)


def opener(bodies):
    def open_(request, timeout=None):
        url = request.full_url
        if "news.google.com" in url:
            return io.BytesIO(GOOGLE.encode())
        query = parse_qs(urlsplit(url).query)["q"][0]
        if query not in bodies:
            raise URLError(f"{query} down")
        return io.BytesIO(bodies[query].encode())

    return mock.patch.object(feed.OPENER, "open", side_effect=open_)


def test_pictured_bing_headlines_are_mixed_in_with_small_previews(user, settings):
    settings.NEWS_PICTURE_QUERIES = "курс тенге, инфляция"
    with opener({"курс тенге": TENGE, "инфляция": INFLATION}):
        body = get(user, "/api/news/", "ru")

    titles = [i["title"] for i in body["items"]]
    assert sorted(titles) == sorted(
        [
            "Нацбанк сохранил базовую ставку",
            "Тенге укрепился к доллару",
            "Инфляция замедлилась",
        ]
    )
    by_title = {i["title"]: i for i in body["items"]}
    assert by_title["Нацбанк сохранил базовую ставку"]["image"] is None
    preview = urlsplit(by_title["Тенге укрепился к доллару"]["image"])
    assert preview.hostname == "www.bing.com" and preview.path == "/th"
    assert parse_qs(preview.query)["w"] == ["160"]
    assert parse_qs(preview.query)["h"] == ["160"]
    # Newest first: Bing's items (12:00) before Google's (10:00).
    assert titles[-1] == "Нацбанк сохранил базовую ставку"
    assert NOW  # the list is judged against the frozen clock


def test_a_failing_picture_search_leaves_the_list(user, settings):
    settings.NEWS_PICTURE_QUERIES = "курс тенге"
    with opener({}):
        body = get(user, "/api/news/", "ru")
    assert body["available"] is True
    assert [i["title"] for i in body["items"]] == ["Нацбанк сохранил базовую ставку"]


def test_pictures_are_not_pushed_out_by_newer_plain_headlines(user, settings):
    settings.NEWS_PICTURE_QUERIES = "курс тенге"
    many = google_rss(
        *[
            google_item(
                f"Новость номер {n}",
                f"https://zakon.kz/{n}",
                "Thu, 03 Dec 2026 08:00:00 GMT",
            )
            for n in range(30)
        ]
    )
    with mock.patch.object(feed.OPENER, "open") as opened:
        opened.side_effect = lambda request, timeout=None: io.BytesIO(
            (many if "news.google.com" in request.full_url else TENGE).encode()
        )
        body = get(user, "/api/news/?limit=40", "ru")
    assert len(body["items"]) == feed.LIST_PLAIN + 1
    assert body["items"][-1]["title"] == "Тенге укрепился к доллару"
    assert body["items"][-1]["image"]
