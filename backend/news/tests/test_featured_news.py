"""GET /api/news/featured/ (Bing News RSS) with the download mocked: no network calls."""

import io
from datetime import UTC, datetime
from unittest import mock
from urllib.error import URLError

import pytest
from django.core.cache import cache
from django.test import override_settings
from rest_framework.test import APIClient

from news import feed
from users.models import User

NOW = datetime(2026, 12, 3, 9, 0, tzinfo=UTC)
# Bing names its namespace after the search URL, so it differs on every query.
NS = "https://www.bing.com/news/search?q=anything&amp;format=rss"


def item(
    title="Нацбанк сохранил базовую ставку",
    article="https://kursiv.media/news/rate",
    image="http://www.bing.com/th?id=ONUT.abc123&amp;pid=News",
    date="Wed, 02 Dec 2026 16:00:00 GMT",
    source="Kursiv",
    description="Регулятор оставил ставку на уровне 15,75%.",
):
    link = (
        "http://www.bing.com/news/apiclick.aspx?ref=FexRss&amp;aid=&amp;url="
        + article.replace(":", "%3a").replace("/", "%2f")
        + "&amp;c=1&amp;mkt=en-ww"
    )
    image_tag = f"<News:Image>{image}</News:Image>" if image else ""
    return (
        f"<item><title>{title}</title><link>{link}</link>"
        f"<description>{description}</description><pubDate>{date}</pubDate>"
        f"<News:Source>{source}</News:Source>{image_tag}"
        "<News:ImageSize>w={0}&amp;h={1}&amp;c=14</News:ImageSize></item>"
    )


def rss(*items):
    return (
        f'<?xml version="1.0" encoding="utf-8" ?><rss version="2.0" xmlns:News="{NS}">'
        f"<channel><title>Bing</title>{''.join(items)}</channel></rss>"
    )


def respond(body):
    return mock.patch.object(
        feed.OPENER, "open", return_value=io.BytesIO(body.encode())
    )


@pytest.fixture(autouse=True)
def frozen_now_and_clean_cache():
    cache.clear()
    with mock.patch.object(feed.timezone, "now", return_value=NOW):
        yield
    cache.clear()


@pytest.fixture
def client(db):
    user = User.objects.create_user("reader@example.test", "a-long-test-pass-42")
    api = APIClient()
    api.force_authenticate(user)
    # These tests cover the Russian feed; other languages are in test_news_languages.py.
    api.credentials(HTTP_ACCEPT_LANGUAGE="ru")
    return api


def featured(client, **params):
    response = client.get("/api/news/featured/", params)
    assert response.status_code == 200
    return response.json()


class TestFeatured:
    def test_returns_headlines_with_picture_summary_and_publisher_link(self, client):
        with respond(rss(item())):
            data = featured(client)
        assert data["available"] is True
        [headline] = data["items"]
        assert headline["title"] == "Нацбанк сохранил базовую ставку"
        assert headline["source"] == "Kursiv"
        assert headline["summary"] == "Регулятор оставил ставку на уровне 15,75%."
        # The publisher's own link, not Bing's click-tracking redirect.
        assert headline["url"] == "https://kursiv.media/news/rate"
        # Thumbnails are always https and card-sized.
        assert headline["image"] == (
            "https://www.bing.com/th?id=ONUT.abc123&pid=News&w=640&h=360&c=14"
        )
        assert headline["published_at"].startswith("2026-12-02T16:00")

    def test_newest_first_and_default_limit_of_three(self, client):
        items = [
            item(
                title=f"Новость {day}",
                article=f"https://example.kz/{day}",
                image=f"http://www.bing.com/th?id=ONUT.img{day}&amp;pid=News",
                date=f"{['Mon', 'Tue', 'Wed'][day % 3]}, 0{day} Dec 2026 10:00:00 GMT",
            )
            for day in (1, 2, 3)
        ]
        items.append(
            item(
                title="Новость 0",
                article="https://example.kz/0",
                image="http://www.bing.com/th?id=ONUT.img0&amp;pid=News",
                date="Mon, 30 Nov 2026 10:00:00 GMT",
            )
        )
        with respond(rss(*items)):
            data = featured(client)
        assert [i["title"] for i in data["items"]] == [
            "Новость 3",
            "Новость 2",
            "Новость 1",
        ]

    def test_limit_is_clamped(self, client):
        items = [
            item(
                title=f"Новость {n}",
                article=f"https://example.kz/{n}",
                image=f"http://www.bing.com/th?id=ONUT.n{n}&amp;pid=News",
            )
            for n in range(8)
        ]
        with respond(rss(*items)):
            assert len(featured(client, limit=1)["items"]) == 1
            assert len(featured(client, limit=99)["items"]) == feed.MAX_FEATURED
            assert len(featured(client, limit="x")["items"]) == 3

    def test_requires_login(self, db):
        assert APIClient().get("/api/news/featured/").status_code == 401

    def test_query_language_and_country_come_from_settings(self):
        with override_settings(NEWS_FEATURED_QUERY_KK="алтын", NEWS_COUNTRY="KZ"):
            url = feed.featured_url("kk")
        assert url.startswith("https://www.bing.com/news/search?")
        assert "format=rss" in url and "setlang=kk" in url and "cc=KZ" in url
        assert "q=%D0%B0%D0%BB%D1%82%D1%8B%D0%BD" in url
        with override_settings(NEWS_FEATURED_QUERY_EN="gold"):
            assert "q=gold" in feed.featured_url("en")
            assert "setlang=en" in feed.featured_url("en")


class TestFiltering:
    def test_items_without_picture_are_left_out(self, client):
        with respond(rss(item(image=""), item(article="https://example.kz/b"))):
            data = featured(client)
        assert [i["url"] for i in data["items"]] == ["https://example.kz/b"]

    @pytest.mark.parametrize(
        "image",
        [
            "https://evil.example/th?id=ONUT.x&amp;pid=News",
            "http://www.bing.com/images/x.jpg",
            "javascript:alert(1)",
            "http://www.bing.com/th?id=bad%20id&amp;pid=News",
        ],
    )
    def test_only_bing_thumbnails_are_accepted_as_pictures(self, client, image):
        with respond(rss(item(image=image))):
            assert featured(client)["items"] == []

    def test_old_items_are_left_out(self, client):
        old = item(date="Fri, 23 Oct 2026 04:55:00 GMT")
        with respond(rss(old)):
            assert featured(client)["items"] == []

    def test_unsafe_publisher_links_are_left_out(self, client):
        with respond(rss(item(article="javascript:alert(1)"))):
            assert featured(client)["items"] == []

    def test_same_picture_from_two_outlets_is_shown_once(self, client):
        twice = rss(item(), item(article="https://another.kz/rate"))
        with respond(twice):
            assert len(featured(client)["items"]) == 1

    def test_html_is_stripped_from_title_and_summary(self, client):
        body = rss(
            item(
                title="&lt;b&gt;Курс&lt;/b&gt; тенге",
                description="&lt;script&gt;x&lt;/script&gt;Тенге укрепился",
            )
        )
        with respond(body):
            [headline] = featured(client)["items"]
        assert headline["title"] == "Курс тенге"
        assert "<" not in headline["summary"]


class TestFailure:
    def test_network_error_gives_an_empty_unavailable_list(self, client):
        with mock.patch.object(feed.OPENER, "open", side_effect=URLError("down")):
            data = featured(client)
        assert data == {**data, "items": [], "available": False}

    def test_featured_failure_does_not_affect_the_headline_list(self, client):
        with mock.patch.object(feed.OPENER, "open", side_effect=URLError("down")):
            featured(client)
        google = (
            '<?xml version="1.0"?><rss><channel><item><title>Курс тенге</title>'
            "<link>https://example.kz/t</link>"
            "<pubDate>Wed, 02 Dec 2026 10:00:00 GMT</pubDate></item></channel></rss>"
        )
        with respond(google):
            data = client.get("/api/news/").json()
        assert data["available"] is True
        assert len(data["items"]) == 1
