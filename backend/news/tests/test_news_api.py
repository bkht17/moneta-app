"""GET /api/news/ with the feed download mocked: no real network calls."""

import io
import json
import socket
from unittest import mock
from urllib.error import URLError
from urllib.request import Request

import pytest
from django.core.cache import cache
from django.test import override_settings
from rest_framework.test import APIClient

from news import feed
from users.models import User

FEED = """<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel><title>Google News</title>
<item>
  <title>Золото дорожает третий день подряд - Kursiv</title>
  <link>https://news.google.com/rss/articles/gold?oc=5</link>
  <pubDate>Wed, 02 Dec 2026 08:20:00 GMT</pubDate>
  <description>&lt;a href="https://kursiv.media"&gt;full text&lt;/a&gt;</description>
  <source url="https://kursiv.media">Kursiv</source>
</item>
<item>
  <title>Нацбанк сохранил базовую ставку - Zakon.kz</title>
  <link>https://news.google.com/rss/articles/rate</link>
  <pubDate>Wed, 02 Dec 2026 14:46:43 GMT</pubDate>
  <source url="https://www.zakon.kz">Zakon.kz</source>
</item>
<item>
  <title>Курс тенге на 3 декабря</title>
  <link>http://example.kz/tenge</link>
  <pubDate>not a date</pubDate>
</item>
</channel></rss>
"""


def item(title, link, source="Example", date="Tue, 01 Dec 2026 09:00:00 GMT"):
    return (
        f"<item><title>{title}</title><link>{link}</link><pubDate>{date}</pubDate>"
        f'<source url="https://example.kz">{source}</source></item>'
    )


def rss(*items):
    body = "".join(items)
    return f'<?xml version="1.0"?><rss><channel>{body}</channel></rss>'


def respond(body):
    """Patch the feed's HTTP opener to answer with this body."""
    data = body.encode() if isinstance(body, str) else body
    return mock.patch.object(feed.OPENER, "open", return_value=io.BytesIO(data))


@pytest.fixture(autouse=True)
def clear_cache():
    cache.clear()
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


class TestNewsEndpoint:
    def test_returns_headlines_newest_first(self, client):
        with respond(FEED) as opened:
            response = client.get("/api/news/")

        assert response.status_code == 200
        body = response.json()
        assert body["available"] is True
        assert body["fetched_at"]
        assert [i["title"] for i in body["items"]] == [
            "Нацбанк сохранил базовую ставку",
            "Золото дорожает третий день подряд",
            "Курс тенге на 3 декабря",
        ]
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
        # Google's feed has no pictures.
        assert first["image"] is None
        assert first["lang"] == "ru"
        assert body["lang"] == "ru"
        assert first["source"] == "Zakon.kz"
        assert first["url"] == "https://news.google.com/rss/articles/rate"
        assert first["published_at"].startswith("2026-12-02T14:46:43")
        # No date in the feed: kept, but without a time and sorted last.
        assert body["items"][2]["published_at"] is None
        # Only the headline is passed on, never the description or article text.
        assert "full text" not in response.content.decode()

        request = opened.call_args.args[0]
        assert request.full_url.startswith("https://news.google.com/rss/search?q=")
        assert "ceid=KZ%3Aru" in request.full_url
        assert opened.call_args.kwargs["timeout"] == 5

    @override_settings(NEWS_QUERY="золото", NEWS_COUNTRY="KZ")
    def test_query_and_country_come_from_settings(self, client):
        with respond(rss()) as opened:
            client.get("/api/news/")
        url = opened.call_args.args[0].full_url
        assert "q=%D0%B7%D0%BE%D0%BB%D0%BE%D1%82%D0%BE" in url
        assert "hl=ru" in url and "ceid=KZ%3Aru" in url

    def test_limit(self, client):
        items = [item(f"Новость {n}", f"https://example.kz/{n}") for n in range(12)]
        with respond(rss(*items)):
            assert len(client.get("/api/news/").json()["items"]) == 10
            assert len(client.get("/api/news/?limit=3").json()["items"]) == 3
            assert len(client.get("/api/news/?limit=0").json()["items"]) == 1
            assert len(client.get("/api/news/?limit=abc").json()["items"]) == 10
            assert len(client.get("/api/news/?limit=500").json()["items"]) == 12

    def test_requires_login(self, db):
        assert APIClient().get("/api/news/").status_code == 401


class TestFeedFailure:
    @pytest.mark.parametrize(
        "error",
        [URLError("no route"), socket.timeout("timed out"), ConnectionResetError()],
    )
    def test_network_error_gives_an_empty_unavailable_list(self, client, error):
        with mock.patch.object(feed.OPENER, "open", side_effect=error):
            response = client.get("/api/news/")

        assert response.status_code == 200
        assert response.json()["items"] == []
        assert response.json()["available"] is False

    @pytest.mark.parametrize(
        "body",
        [
            "<html>Sorry, not a feed",
            # Billion laughs: entity declarations are refused by defusedxml.
            '<?xml version="1.0"?><!DOCTYPE r [<!ENTITY a "aaaaaaaaaa">'
            '<!ENTITY b "&a;&a;&a;&a;&a;&a;&a;&a;">]><rss><channel>'
            "<item><title>&b;</title><link>https://example.kz</link></item>"
            "</channel></rss>",
            b"x" * (feed.MAX_BYTES + 10),
        ],
        ids=["not-xml", "xml-bomb", "too-large"],
    )
    def test_unusable_feed_gives_an_empty_unavailable_list(self, client, body):
        with respond(body):
            response = client.get("/api/news/")
        assert response.json() == {
            "items": [],
            "available": False,
            "fetched_at": response.json()["fetched_at"],
            "lang": "ru",
        }

    def test_without_defusedxml_news_is_unavailable_not_unsafe(self, client):
        with respond(FEED), mock.patch.object(feed, "fromstring", None):
            response = client.get("/api/news/")
        assert response.status_code == 200
        assert response.json()["available"] is False

    def test_redirect_to_another_host_is_refused(self):
        handler = feed._FeedRedirects()
        request = Request("https://news.google.com/rss/search?q=x")
        with pytest.raises(URLError):
            handler.redirect_request(
                request, None, 302, "Found", {}, "https://evil.example/rss"
            )

    def test_redirect_within_the_same_host_is_followed(self):
        handler = feed._FeedRedirects()
        request = Request("https://www.bing.com/news/search?q=x")
        followed = handler.redirect_request(
            request, None, 302, "Found", {}, "https://www.bing.com/news/search?q=y"
        )
        assert followed.full_url == "https://www.bing.com/news/search?q=y"

    def test_redirect_to_plain_http_is_refused(self):
        handler = feed._FeedRedirects()
        request = Request("https://news.google.com/rss/search?q=x")
        with pytest.raises(URLError):
            handler.redirect_request(
                request, None, 302, "Found", {}, "http://news.google.com/rss"
            )


class TestCaching:
    def test_second_request_is_served_from_the_cache(self, client):
        with respond(FEED) as opened:
            first = client.get("/api/news/").json()
            second = client.get("/api/news/?limit=1").json()
        assert opened.call_count == 1
        assert second["items"] == first["items"][:1]
        assert second["fetched_at"] == first["fetched_at"]

    def test_results_are_cached_for_the_configured_time(self, client):
        with respond(FEED), mock.patch.object(feed.cache, "set") as cache_set:
            client.get("/api/news/")
        assert 1800 in [call.args[2] for call in cache_set.call_args_list]

    def test_a_failure_is_cached_briefly(self, client):
        with mock.patch.object(feed.OPENER, "open", side_effect=URLError("down")) as o:
            client.get("/api/news/")
            client.get("/api/news/")
        assert o.call_count == 1

        with mock.patch.object(feed.cache, "set") as cache_set:
            cache.clear()
            with mock.patch.object(feed.OPENER, "open", side_effect=URLError("down")):
                client.get("/api/news/")
        assert cache_set.call_args.args[2] == feed.FAILURE_CACHE_SECONDS

    def test_changing_the_query_does_not_reuse_the_old_cache(self, client):
        with respond(FEED) as opened:
            client.get("/api/news/")
            with override_settings(NEWS_QUERY="золото"):
                client.get("/api/news/")
        assert opened.call_count == 2


class TestSanitising:
    def test_unsafe_links_are_dropped(self, client):
        body = rss(
            item("Обычная ссылка", "https://example.kz/ok"),
            item("Скрипт", "javascript:alert(1)"),
            item("Данные", "data:text/html,hi"),
            item("FTP", "ftp://example.kz/file"),
            item("Без хоста", "https:///path"),
            item("Пустая", ""),
            item("Пробел", "https://example.kz/a b"),
        )
        with respond(body):
            items = client.get("/api/news/").json()["items"]
        assert [i["title"] for i in items] == ["Обычная ссылка"]

    def test_html_is_stripped_from_titles_and_sources(self, client):
        body = rss(
            item(
                "&lt;b&gt;Золото&lt;/b&gt; &amp;lt;script&amp;gt;x&amp;lt;/script&amp;gt;"
                " растёт   на&#160;2%",
                "https://example.kz/gold",
                source="&lt;i&gt;Kursiv&lt;/i&gt;",
            ),
            item("<![CDATA[<img src=x onerror=alert(1)>]]>", "https://example.kz/e"),
        )
        with respond(body):
            items = client.get("/api/news/").json()["items"]
        assert items[0]["title"] == "Золото x растёт на 2%"
        assert items[0]["source"] == "Kursiv"
        # A title that is nothing but markup leaves nothing to show, so it is dropped.
        assert len(items) == 1

    def test_duplicate_links_are_shown_once(self, client):
        body = rss(
            item("Одна новость", "https://example.kz/same"),
            item("Та же новость", "https://example.kz/same"),
        )
        with respond(body):
            items = client.get("/api/news/").json()["items"]
        assert len(items) == 1


def yahoo_answer(*entries):
    return json.dumps({"news": list(entries)}).encode()


def yahoo_entry(title, link, publisher="Reuters", stamp=1796730000, thumb=None):
    entry = {
        "title": title,
        "link": link,
        "publisher": publisher,
        "providerPublishTime": stamp,
    }
    if thumb:
        entry["thumbnail"] = {
            "resolutions": [
                {
                    "url": "https://media.zenfs.com/big.jpg",
                    "tag": "original",
                    "width": 4000,
                },
                {"url": thumb, "tag": "140x140", "width": 140},
            ]
        }
    return entry


class TestYahooNews:
    @override_settings(NEWS_YAHOO_QUERIES="^GSPC, gold")
    def test_merges_searches_newest_first_with_previews(self, client):
        answers = {
            "%5EGSPC": yahoo_answer(
                yahoo_entry(
                    "Stocks edge higher",
                    "https://finance.yahoo.com/news/stocks.html",
                    stamp=1796730000,
                    thumb="https://s.yimg.com/lo/mysterio/api/ABC/140x140.jpg",
                ),
                # Not on Yahoo's image host: shown without a picture.
                yahoo_entry(
                    "Fed holds rates",
                    "https://finance.yahoo.com/news/fed.html",
                    publisher="",
                    stamp=1796720000,
                    thumb="https://evil.example/pixel.gif",
                ),
            ),
            "gold": yahoo_answer(
                yahoo_entry(
                    "Gold near record",
                    "https://finance.yahoo.com/news/gold.html",
                    stamp=1796740000,
                ),
                # The same story found by both searches is listed once.
                yahoo_entry(
                    "Stocks edge higher", "https://finance.yahoo.com/news/stocks.html"
                ),
                {"title": "No link"},
            ),
        }

        def opened(request, timeout):
            query = request.full_url.split("q=")[1].split("&")[0]
            return io.BytesIO(answers[query])

        with mock.patch.object(feed.OPENER, "open", side_effect=opened):
            response = client.get("/api/news/yahoo/")

        assert response.status_code == 200
        body = response.json()
        assert body["available"] is True
        # English whatever the app language: Yahoo has no Russian or Kazakh edition.
        assert body["lang"] == "en"
        assert [i["title"] for i in body["items"]] == [
            "Gold near record",
            "Stocks edge higher",
            "Fed holds rates",
        ]
        gold, stocks, fed = body["items"]
        assert gold["image"] is None
        assert stocks["image"] == "https://s.yimg.com/lo/mysterio/api/ABC/140x140.jpg"
        assert fed["image"] is None
        assert stocks["source"] == "Reuters"
        assert fed["source"] == "Yahoo Finance"
        assert gold["published_at"].startswith("2026-")

    @override_settings(NEWS_YAHOO_QUERIES="^GSPC,gold")
    def test_one_failing_search_leaves_the_other(self, client):
        def opened(request, timeout):
            if "q=gold" in request.full_url:
                raise URLError("down")
            stocks = yahoo_entry("Stocks", "https://finance.yahoo.com/s.html")
            return io.BytesIO(yahoo_answer(stocks))

        with mock.patch.object(feed.OPENER, "open", side_effect=opened):
            body = client.get("/api/news/yahoo/?limit=5").json()
        assert body["available"] is True
        assert [i["title"] for i in body["items"]] == ["Stocks"]

    def test_unavailable_when_yahoo_does_not_answer(self, client):
        with mock.patch.object(feed.OPENER, "open", side_effect=URLError("down")):
            body = client.get("/api/news/yahoo/").json()
        assert body["available"] is False
        assert body["items"] == []
