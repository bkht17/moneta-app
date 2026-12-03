"""Finance headlines for Kazakhstan from public RSS search feeds.

- The headline list comes from the Google News RSS search.
- A few featured headlines with a picture come from the Bing News RSS search, which,
  unlike Google's feed, carries a thumbnail and the publisher's own link.

Feeds are read on the server (no CORS, no keys in the browser) and cached, so page loads
don't hit them. Only the title, source name, time, link and (for featured items) a
one-line summary and thumbnail are kept: never the article text. Headlines are shown as
they are; MONETA adds no advice of its own.
"""

import hashlib
import html
import logging
import re
from datetime import UTC, datetime, timedelta
from email.utils import parsedate_to_datetime
from http.client import HTTPException
from urllib.error import URLError
from urllib.parse import parse_qs, urlencode, urlsplit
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
FEATURED_URL = "https://www.bing.com/news/search"
FEATURED_HOST = urlsplit(FEATURED_URL).hostname
# Thumbnails are served by Bing's image endpoint; nothing else is accepted as a picture.
THUMB_PATH = "/th"
THUMB_SIZE = {"w": "640", "h": "360", "c": "14"}
MAX_FEATURED = 6
# Older items turn up in search results; featured headlines must be about now.
FEATURED_MAX_AGE = timedelta(days=4)
MAX_ITEMS = 30
MAX_BYTES = 2 * 1024 * 1024
# A failed fetch is retried after two minutes, not on every page load.
FAILURE_CACHE_SECONDS = 120
USER_AGENT = "MONETA-news/1.0"


class _FeedRedirects(HTTPRedirectHandler):
    """Google sends some editions to another one (KZ:ru -> RU:ru). Follow redirects only
    within the host that was asked, over https."""

    def redirect_request(self, req, fp, code, msg, headers, newurl):
        target = urlsplit(newurl)
        asked = urlsplit(req.full_url).hostname
        if target.scheme != "https" or target.hostname != asked:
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


def _fetch_cached(url, parse, label):
    """{"items": [...], "available": bool, "fetched_at": iso}. Never raises: a failing
    feed gives an empty, unavailable result so the app shows a calm notice instead."""
    key = _cache_key(url)
    cached = cache.get(key)
    if cached is not None:
        return cached

    fetched_at = timezone.now().isoformat()
    try:
        items = parse(_download(url))
    except (
        OSError,
        HTTPException,
        ValueError,
        ParseError,
        DefusedXmlException,
    ) as exc:
        logger.warning("%s unavailable: %s", label, exc)
        result = {"items": [], "available": False, "fetched_at": fetched_at}
        cache.set(key, result, FAILURE_CACHE_SECONDS)
        return result

    result = {"items": items, "available": True, "fetched_at": fetched_at}
    cache.set(key, result, settings.NEWS_CACHE_SECONDS)
    return result


def get_headlines():
    """The headline list (Google News)."""
    return _fetch_cached(feed_url(), parse_feed, "News feed")


# Featured headlines with a picture (Bing News) -------------------------------------


def featured_url():
    query = urlencode(
        {
            "q": settings.NEWS_FEATURED_QUERY,
            "format": "rss",
            "setlang": settings.NEWS_LANGUAGE,
            "cc": settings.NEWS_COUNTRY,
        }
    )
    return f"{FEATURED_URL}?{query}"


def _local(tag):
    # Bing puts its own fields in a namespace whose URI is the search URL itself, so
    # they are matched by local name.
    return tag.rsplit("}", 1)[-1]


def _child_text(node, name):
    for child in node:
        if _local(child.tag) == name:
            return child.text or ""
    return ""


def thumbnail_url(value):
    """Bing's thumbnail link, over https and at card size; None for anything else."""
    value = (value or "").strip()
    if not is_web_link(value):
        return None
    parts = urlsplit(value)
    if parts.hostname != FEATURED_HOST or parts.path != THUMB_PATH:
        return None
    image_id = parse_qs(parts.query).get("id", [""])[0]
    if not re.fullmatch(r"[A-Za-z0-9._-]{1,200}", image_id):
        return None
    query = urlencode({"id": image_id, "pid": "News", **THUMB_SIZE})
    return f"https://{FEATURED_HOST}{THUMB_PATH}?{query}"


def publisher_url(link):
    """Bing wraps each link in a click-tracking redirect; use the publisher's own URL."""
    parts = urlsplit((link or "").strip())
    if parts.hostname == FEATURED_HOST and parts.path.endswith("apiclick.aspx"):
        target = parse_qs(parts.query).get("url", [""])[0]
        return target if is_web_link(target) else None
    return link.strip() if is_web_link(link) else None


def _featured_item(node, now):
    url = publisher_url(node.findtext("link"))
    image = thumbnail_url(_child_text(node, "Image"))
    title = clean_text(node.findtext("title"))
    published = _published(node.findtext("pubDate"))
    if not (url and image and title and published):
        return None
    if now - published > FEATURED_MAX_AGE:
        return None
    return {
        "id": hashlib.sha256(url.encode()).hexdigest()[:16],
        "title": title[:300],
        "source": clean_text(_child_text(node, "Source"))[:80],
        "summary": clean_text(node.findtext("description"))[:240],
        "image": image,
        "published": published,
        "url": url,
    }


def parse_featured(data):
    """Bing RSS bytes -> recent headlines that have a picture, newest first."""
    if fromstring is None:
        raise ValueError("defusedxml is not installed: pip install -r requirements.txt")
    root = fromstring(data, forbid_dtd=True)
    now = timezone.now()
    items, seen = [], set()
    for node in root.iterfind("./channel/item"):
        item = _featured_item(node, now)
        # The same story from two outlets often shares a picture: show it once.
        if item and item["id"] not in seen and item["image"] not in seen:
            seen.update((item["id"], item["image"]))
            items.append(item)
    items.sort(key=lambda i: i["published"], reverse=True)
    for item in items:
        item["published_at"] = item.pop("published").isoformat()
    return items[:MAX_FEATURED]


def get_featured():
    """A few recent headlines with a picture (Bing News), for the Overview."""
    return _fetch_cached(featured_url(), parse_featured, "Featured news feed")
