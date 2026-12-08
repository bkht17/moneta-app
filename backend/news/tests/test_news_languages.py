"""News in the app's language: which feed each language reads, how Kazakh is topped up
with Russian, fallbacks and the per-language cache. Downloads are mocked by URL."""

import io
from datetime import UTC, datetime
from unittest import mock
from urllib.error import URLError

import pytest
from django.core.cache import cache
from rest_framework.test import APIClient

from news import feed
from users.models import User

NOW = datetime(2026, 12, 3, 9, 0, tzinfo=UTC)
NS = "https://www.bing.com/news/search?q=x"


def google_item(title, link, date="Wed, 02 Dec 2026 10:00:00 GMT"):
    return (
        f"<item><title>{title}</title><link>{link}</link><pubDate>{date}</pubDate>"
        '<source url="https://example.kz">Example</source></item>'
    )


def bing_item(title, article, image=True, date="Wed, 02 Dec 2026 12:00:00 GMT"):
    link = "http://www.bing.com/news/apiclick.aspx?ref=FexRss&amp;url=" + (
        article.replace(":", "%3a").replace("/", "%2f")
    )
    picture = (
        f"<News:Image>http://www.bing.com/th?id=ONUT.{abs(hash(article))}"
        "&amp;pid=News</News:Image>"
        if image
        else ""
    )
    return (
        f"<item><title>{title}</title><link>{link}</link><description>Қысқаша</description>"
        f"<pubDate>{date}</pubDate><News:Source>Kazinform</News:Source>{picture}</item>"
    )


def google_rss(*items):
    return f'<?xml version="1.0"?><rss><channel>{"".join(items)}</channel></rss>'


def bing_rss(*items):
    return (
        f'<?xml version="1.0"?><rss xmlns:News="{NS}"><channel>'
        f"{''.join(items)}</channel></rss>"
    )


RU = google_rss(
    google_item("Нацбанк сохранил базовую ставку", "https://zakon.kz/rate"),
    google_item("Курс тенге на 3 декабря", "https://zakon.kz/tenge"),
)
EN = google_rss(
    google_item("National Bank keeps the base rate", "https://astanatimes.com/rate"),
)
KK_FEW = bing_rss(
    bing_item("Ұлттық банк базалық мөлшерлемені сақтады", "https://kazinform.kz/1"),
    bing_item("Теңге бағамы әлсіреді", "https://kazinform.kz/2"),
)
KK_MANY = bing_rss(
    *[
        bing_item(f"Ұлттық банк жаңалығы {n}", f"https://kazinform.kz/{n}")
        for n in range(7)
    ]
)


def feeds(**bodies):
    """Answer each download by the feed it asks for: google_ru, google_en, bing_kk, …
    A missing body means that feed is down."""

    def open_(request, timeout=None):
        url = request.full_url
        host = "google" if "news.google.com" in url else "bing"
        if host == "google":
            lang = "en" if "hl=en" in url else "ru"
        else:
            lang = url.split("setlang=")[1][:2]
        body = bodies.get(f"{host}_{lang}")
        if body is None:
            raise URLError(f"{host} {lang} down")
        return io.BytesIO(body.encode())

    return mock.patch.object(feed.OPENER, "open", side_effect=open_)


@pytest.fixture(autouse=True)
def frozen_now_and_clean_cache():
    cache.clear()
    with mock.patch.object(feed.timezone, "now", return_value=NOW):
        yield
    cache.clear()


@pytest.fixture
def user(db):
    return User.objects.create_user("reader@example.test", "a-long-test-pass-42")


def get(user, path, lang):
    api = APIClient()
    api.force_authenticate(user)
    response = api.get(path, HTTP_ACCEPT_LANGUAGE=lang)
    assert response.status_code == 200
    return response.json()


def urls(opened):
    return [call.args[0].full_url for call in opened.call_args_list]


class TestHeadlineList:
    def test_english_reads_the_english_google_edition(self, user):
        with feeds(google_en=EN) as opened:
            body = get(user, "/api/news/", "en")
        assert body["lang"] == "en"
        assert [i["title"] for i in body["items"]] == [
            "National Bank keeps the base rate"
        ]
        assert body["items"][0]["lang"] == "en"
        [url] = urls(opened)
        assert "hl=en-US" in url and "ceid=US%3Aen" in url
        assert "Kazakhstan" in url

    def test_kazakh_comes_from_bing_and_does_not_ask_google_when_enough(self, user):
        with feeds(bing_kk=KK_MANY) as opened:
            body = get(user, "/api/news/", "kk")
        assert len(body["items"]) == 7
        assert {i["lang"] for i in body["items"]} == {"kk"}
        assert all("www.bing.com" in url for url in urls(opened))
        # The list carries headline fields and a small preview, not the summary.
        first = body["items"][0]
        assert set(first) == {
            "id",
            "title",
            "source",
            "published_at",
            "url",
            "lang",
            "image",
        }
        assert "w=160" in first["image"]

    def test_few_kazakh_headlines_are_topped_up_with_russian_after_them(self, user):
        with feeds(bing_kk=KK_FEW, google_ru=RU):
            body = get(user, "/api/news/", "kk")
        assert [i["lang"] for i in body["items"]] == ["kk", "kk", "ru", "ru"]
        assert body["available"] is True

    def test_english_falls_back_to_russian_when_its_feed_is_down(self, user):
        with feeds(google_ru=RU):
            body = get(user, "/api/news/", "en")
        assert body["lang"] == "en"
        assert body["available"] is True
        assert {i["lang"] for i in body["items"]} == {"ru"}

    def test_unknown_languages_get_english(self, user):
        with feeds(google_en=EN):
            body = get(user, "/api/news/", "de")
        assert body["lang"] == "en"


class TestFeatured:
    def test_kazakh_cards_come_from_the_kazakh_bing_search(self, user):
        with feeds(bing_kk=KK_MANY) as opened:
            body = get(user, "/api/news/featured/", "kk")
        assert len(body["items"]) == 3
        assert {i["lang"] for i in body["items"]} == {"kk"}
        assert all("setlang=kk" in url for url in urls(opened))
        assert body["items"][0]["image"].startswith("https://www.bing.com/th?")

    def test_too_few_pictures_are_topped_up_with_russian_cards(self, user):
        ru_cards = bing_rss(bing_item("Нацбанк сохранил ставку", "https://zakon.kz/1"))
        with feeds(bing_kk=KK_FEW, bing_ru=ru_cards):
            body = get(user, "/api/news/featured/", "kk")
        assert [i["lang"] for i in body["items"]] == ["kk", "kk", "ru"]


class TestCacheAndFallback:
    def test_each_language_is_downloaded_once_and_then_served_from_the_cache(
        self, user
    ):
        with feeds(google_en=EN, google_ru=RU) as opened:
            get(user, "/api/news/", "en")
            get(user, "/api/news/", "ru")
            get(user, "/api/news/", "en")
            get(user, "/api/news/", "ru")
        assert opened.call_count == 2

    def test_kazakh_list_and_cards_share_one_download(self, user):
        with feeds(bing_kk=KK_MANY) as opened:
            get(user, "/api/news/", "kk")
            get(user, "/api/news/featured/", "kk")
        assert opened.call_count == 1

    def test_a_failed_refresh_serves_the_last_good_copy(self, user):
        with feeds(google_ru=RU):
            first = get(user, "/api/news/", "ru")
        # The fresh copy expires; the next download fails (e.g. a 429 rate limit).
        cache.delete(feed._cache_key(feed.feed_url("ru")))
        with feeds() as opened:
            again = get(user, "/api/news/", "ru")
        assert opened.call_count == 1
        assert again["available"] is True
        assert again["items"] == first["items"]


@pytest.mark.parametrize(
    "text, lang",
    [
        ("Теңге бағамы әлсіреді", "kk"),
        ("Курс тенге на 3 декабря", "ru"),
        ("Tenge weakened in November", "en"),
    ],
)
def test_text_language(text, lang):
    assert feed.text_language(text) == lang


@pytest.mark.parametrize(
    "code, lang", [("kk", "kk"), ("ru-ru", "ru"), ("en-us", "en"), ("de", "en")]
)
def test_news_language(code, lang):
    assert feed.news_language(code) == lang
