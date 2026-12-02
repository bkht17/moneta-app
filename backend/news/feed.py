"""Finance headlines for Kazakhstan from the Google News RSS search feed.

The feed is read on the server (no CORS, no keys in the browser) and cached, so page loads
don't hit it. Only the title, source name, time and link of each item are kept: never the
article text. Headlines are shown as they are; MONETA adds no advice of its own.
"""

import hashlib
import html
import logging
import re
from datetime import UTC, datetime
from email.utils import parsedate_to_datetime
from http.client import HTTPException
from urllib.error import URLError
from urllib.parse import urlencode, urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener
from xml.etree.ElementTree import ParseError  # the error class only; defusedxml parses

from django.conf import settings
from django.core.cache import cache
from django.utils import timezone
from django.utils.html import strip_tags

try:
    from defusedxml import DefusedXmlException
    from defusedxml.ElementTree import fromstring
except ImportError:
    # An environment set up before defusedxml joined requirements.txt, e.g. a Docker image
    # that wasn't rebuilt: the API keeps running and news is unavailable (see parse_feed).
    DefusedXmlException = ValueError
    fromstring = None

logger = logging.getLogger(__name__)

FEED_URL = "https://news.google.com/rss/search"
FEED_HOST = urlsplit(FEED_URL).hostname
MAX_ITEMS = 30
MAX_BYTES = 2 * 1024 * 1024
# A failed fetch is retried after two minutes, not on every page load.
FAILURE_CACHE_SECONDS = 120
USER_AGENT = "MONETA-news/1.0"


class _FeedRedirects(HTTPRedirectHandler):
    """Google sends some editions to another one (KZ:ru -> RU:ru). Follow redirects only
    within the feed's own host, over https."""

    def redirect_request(self, req, fp, code, msg, headers, newurl):
        target = urlsplit(newurl)
        if target.scheme != "https" or target.hostname != FEED_HOST:
            raise URLError(f"redirect away from the news feed refused: {newurl}")
        return super().redirect_request(req, fp, code, msg, headers, newurl)


OPENER = build_opener(_FeedRedirects)


def feed_url():
    language, country = settings.NEWS_LANGUAGE, settings.NEWS_COUNTRY
    query = urlencode(
        {
            "q": settings.NEWS_QUERY,
            "hl": language,
            "gl": country,
            "ceid": f"{country}:{language}",
        }
    )
    return f"{FEED_URL}?{query}"


def _cache_key(url):
    # A new query or language in the settings must not be answered from the old cache.
    return "news:headlines:" + hashlib.sha256(url.encode()).hexdigest()[:16]


def _download(url):
    request = Request(url, headers={"User-Agent": USER_AGENT})
    with OPENER.open(request, timeout=settings.NEWS_TIMEOUT_SECONDS) as response:
        data = response.read(MAX_BYTES + 1)
    if len(data) > MAX_BYTES:
        raise ValueError("news feed is larger than expected")
    return data


_SPACES = re.compile(r"\s+")


def clean_text(value):
    """Plain text only: tags removed (also ones hidden behind entities), spaces folded."""
    text = strip_tags(html.unescape(strip_tags(value or "")))
    return _SPACES.sub(" ", text).strip()


def is_web_link(url):
    if not url or len(url) > 2000 or _SPACES.search(url):
        return False
    parts = urlsplit(url)
    return parts.scheme in ("http", "https") and bool(parts.hostname)


def _published(value):
    try:
        moment = parsedate_to_datetime(value)
    except (TypeError, ValueError, IndexError):
        return None
    if moment.tzinfo is None:
        moment = moment.replace(tzinfo=UTC)
    return moment


def _item(node):
    url = (node.findtext("link") or "").strip()
    if not is_web_link(url):
        return None
    source = clean_text(node.findtext("source"))[:80]
    title = clean_text(node.findtext("title"))
    # Google News appends " - Source" to every title; the source is shown on its own.
    suffix = f" - {source}"
    if source and title.endswith(suffix) and len(title) > len(suffix):
        title = title[: -len(suffix)].rstrip()
    if not title:
        return None
    return {
        "id": hashlib.sha256(url.encode()).hexdigest()[:16],
        "title": title[:300],
        "source": source,
        "published": _published(node.findtext("pubDate")),
        "url": url,
    }


def parse_feed(data):
    """RSS bytes -> newest-first headlines. DTDs and entities are refused (defusedxml)."""
    if fromstring is None:
        # Never fall back to the standard-library parser on untrusted input.
        raise ValueError("defusedxml is not installed: pip install -r requirements.txt")
    root = fromstring(data, forbid_dtd=True)
    items, seen = [], set()
    for node in root.iterfind("./channel/item"):
        item = _item(node)
        if item and item["id"] not in seen:
            seen.add(item["id"])
            items.append(item)
    oldest = datetime.min.replace(tzinfo=UTC)
    items.sort(key=lambda i: i["published"] or oldest, reverse=True)
    for item in items:
        moment = item.pop("published")
        item["published_at"] = moment.isoformat() if moment else None
    return items[:MAX_ITEMS]


def get_headlines():
    """{"items": [...], "available": bool, "fetched_at": iso}. Never raises: a failing
    feed gives an empty, unavailable result so the app shows a calm notice instead."""
    url = feed_url()
    key = _cache_key(url)
    cached = cache.get(key)
    if cached is not None:
        return cached

    fetched_at = timezone.now().isoformat()
    try:
        items = parse_feed(_download(url))
    except (
        OSError,
        HTTPException,
        ValueError,
        ParseError,
        DefusedXmlException,
    ) as exc:
        logger.warning("News feed unavailable: %s", exc)
        result = {"items": [], "available": False, "fetched_at": fetched_at}
        cache.set(key, result, FAILURE_CACHE_SECONDS)
        return result

    result = {"items": items, "available": True, "fetched_at": fetched_at}
    cache.set(key, result, settings.NEWS_CACHE_SECONDS)
    return result
