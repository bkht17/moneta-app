"""Finance headlines for Kazakhstan from public RSS search feeds, in the app's language.

- English and Russian headline lists come from the Google News RSS search.
- Kazakh comes from the Bing News RSS search: Google News has no Kazakh edition and
  answers Kazakh searches with its Russian edition, which is mostly news about Russia.
  When there are only a few Kazakh headlines, Russian ones fill the list after them.
- Featured headlines with a picture (all languages) come from Bing, whose feed, unlike
  Google's, carries a thumbnail and the publisher's own link.

Each feed is downloaded only when someone asks for that language, then served to everyone
from the cache. If a download fails, the last good copy is served instead of nothing.

Feeds are read on the server (no CORS, no keys in the browser) and cached, so page loads
don't hit them. Only the title, source name, time, link and (for featured items) a
one-line summary and thumbnail are kept: never the article text. Headlines are shown as
they are; MONETA adds no advice of its own.
"""

import hashlib
import html
import json
import logging
import re
from concurrent.futures import ThreadPoolExecutor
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


LANGS = ("en", "kk", "ru")
# Russian is what most readers in Kazakhstan read besides Kazakh: it fills in gaps.
FALLBACK_LANG = "ru"
# Fewer Kazakh headlines than this and the list is topped up with Russian ones.
MIN_LIST = 6
MIN_FEATURED = 3
# A failed download is answered with the last good copy for up to a day.
LAST_GOOD_SECONDS = 24 * 60 * 60

_KAZAKH_LETTERS = re.compile(r"[әғқңөұүһіӘҒҚҢӨҰҮҺІ]")
_CYRILLIC = re.compile(r"[а-яёА-ЯЁ]")


def news_language(code):
    """The app language for a request ("en", "kk" or "ru"); English for anything else."""
    code = (code or "").lower()[:2]
    return code if code in LANGS else "en"


def text_language(text):
    """The language a headline is written in, so the page can mark it for screen
    readers and say when some headlines are not in the chosen language."""
    if _KAZAKH_LETTERS.search(text):
        return "kk"
    return "ru" if _CYRILLIC.search(text) else "en"


def feed_url(lang="ru"):
    """Google News search for English or Russian (Kazakh comes from Bing)."""
    if lang == "en":
        query, hl, country = settings.NEWS_QUERY_EN, "en-US", "US"
    else:
        query, hl, country = settings.NEWS_QUERY, "ru", settings.NEWS_COUNTRY
    params = {"q": query, "hl": hl, "gl": country, "ceid": f"{country}:{hl[:2]}"}
    return f"{FEED_URL}?{urlencode(params)}"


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
        "lang": text_language(title),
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
        last = cache.get(key + ":last")
        # A rate limit or an outage shows the last good copy rather than nothing.
        result = (
            {**last, "stale": True}
            if last
            else {"items": [], "available": False, "fetched_at": fetched_at}
        )
        cache.set(key, result, FAILURE_CACHE_SECONDS)
        return result

    result = {"items": items, "available": True, "fetched_at": fetched_at}
    cache.set(key, result, settings.NEWS_CACHE_SECONDS)
    cache.set(key + ":last", result, LAST_GOOD_SECONDS)
    return result


# Featured headlines with a picture (Bing News) -------------------------------------


def featured_url(lang="ru", query=None):
    queries = {
        "en": settings.NEWS_FEATURED_QUERY_EN,
        "kk": settings.NEWS_FEATURED_QUERY_KK,
        "ru": settings.NEWS_FEATURED_QUERY,
    }
    params = {
        "q": query or queries[lang],
        "format": "rss",
        "setlang": lang,
        "cc": settings.NEWS_COUNTRY,
    }
    return f"{FEATURED_URL}?{urlencode(params)}"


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


LIST_THUMB_SIZE = {"w": "160", "h": "160", "c": "7"}


def small_thumbnail(url):
    """The same Bing picture as a 160x160 crop, for a preview beside a headline."""
    if not url:
        return None
    parts = urlsplit(url)
    image_id = parse_qs(parts.query).get("id", [""])[0]
    query = urlencode({"id": image_id, "pid": "News", **LIST_THUMB_SIZE})
    return f"https://{FEATURED_HOST}{THUMB_PATH}?{query}"


def publisher_url(link):
    """Bing wraps each link in a click-tracking redirect; use the publisher's own URL."""
    parts = urlsplit((link or "").strip())
    if parts.hostname == FEATURED_HOST and parts.path.endswith("apiclick.aspx"):
        target = parse_qs(parts.query).get("url", [""])[0]
        return target if is_web_link(target) else None
    return link.strip() if is_web_link(link) else None


def _bing_item(node):
    url = publisher_url(node.findtext("link"))
    title = clean_text(node.findtext("title"))
    if not (url and title):
        return None
    published = _published(node.findtext("pubDate"))
    return {
        "id": hashlib.sha256(url.encode()).hexdigest()[:16],
        "title": title[:300],
        "source": clean_text(_child_text(node, "Source"))[:80],
        "summary": clean_text(node.findtext("description"))[:240],
        # Not every Bing item has a picture; only those with one become featured cards.
        "image": thumbnail_url(_child_text(node, "Image")),
        "published": published,
        "url": url,
        "lang": text_language(title),
    }


def parse_bing(data):
    """Bing RSS bytes -> every usable headline, newest first. One download serves both
    the featured cards and, for Kazakh, the headline list."""
    if fromstring is None:
        raise ValueError("defusedxml is not installed: pip install -r requirements.txt")
    root = fromstring(data, forbid_dtd=True)
    items, seen = [], set()
    for node in root.iterfind("./channel/item"):
        item = _bing_item(node)
        if item and item["id"] not in seen:
            seen.add(item["id"])
            items.append(item)
    oldest = datetime.min.replace(tzinfo=UTC)
    items.sort(key=lambda i: i["published"] or oldest, reverse=True)
    for item in items:
        moment = item.pop("published")
        item["published_at"] = moment.isoformat() if moment else None
    return items[:MAX_ITEMS]


# Composing the answer for one language ----------------------------------------------

HEADLINE_FIELDS = ("id", "title", "source", "published_at", "url", "lang")
LIST_FIELDS = HEADLINE_FIELDS + ("image",)
# Pictured headlines mixed into a list must be as recent as the list itself.
LIST_MAX_AGE = timedelta(days=2)
# Google's newest headlines are often all newer than Bing's pictured ones: the list takes
# this many of each, so the pictures aren't pushed out of it.
LIST_PLAIN = 20
LIST_PICTURED = 20
LIST_MAX = LIST_PLAIN + LIST_PICTURED
FEATURED_FIELDS = HEADLINE_FIELDS + ("summary", "image")


def _google(lang):
    return _fetch_cached(feed_url(lang), parse_feed, f"News feed ({lang})")


def _bing(lang, query=None):
    label = f"Bing news feed ({lang}{', ' + query if query else ''})"
    return _fetch_cached(featured_url(lang, query), parse_bing, label)


def _picture_queries(lang):
    value = {
        "en": settings.NEWS_PICTURE_QUERIES_EN,
        "kk": settings.NEWS_PICTURE_QUERIES_KK,
        "ru": settings.NEWS_PICTURE_QUERIES,
    }[lang]
    return [q.strip() for q in value.split(",") if q.strip()]


def _with_pictures(answer, lang):
    """The list with recent Bing headlines that have a picture mixed in, newest first.
    Google's feed has no pictures; these give the list previews. Each item gets a small
    160x160 preview, or None."""
    queries = _picture_queries(lang)
    feeds = []
    if queries:
        with ThreadPoolExecutor(max_workers=len(queries)) as pool:
            feeds = list(pool.map(lambda q: _bing(lang, q), queries))
    now = timezone.now()
    items = [
        {**item, "image": small_thumbnail(item.get("image"))}
        for item in answer["items"][:LIST_PLAIN]
    ]
    have = {item["id"] for item in items}
    added = 0
    for feed in feeds:
        for item in feed["items"]:
            if (
                item["id"] in have
                or not item.get("image")
                or not item.get("published_at")
            ):
                continue
            if now - datetime.fromisoformat(item["published_at"]) > LIST_MAX_AGE:
                continue
            if added >= LIST_PICTURED:
                break
            added += 1
            have.add(item["id"])
            items.append({**item, "image": small_thumbnail(item["image"])})
    oldest = "0"
    items.sort(key=lambda i: i.get("published_at") or oldest, reverse=True)
    return {
        **answer,
        "items": _pick(items[:LIST_MAX], LIST_FIELDS),
        "available": answer["available"] or any(feed["available"] for feed in feeds),
    }


def _pick(items, fields):
    return [{field: item.get(field) for field in fields} for item in items]


def _top_up(items, extra, limit):
    """`items` first, then headlines from `extra` that aren't already there."""
    have = {item["id"] for item in items}
    return (items + [item for item in extra if item["id"] not in have])[:limit]


def _answer(lang, items, *feeds):
    return {
        "items": items,
        "available": any(feed["available"] for feed in feeds),
        "fetched_at": feeds[0]["fetched_at"],
        "lang": lang,
    }


def get_headlines(lang="ru"):
    """The headline list in `lang`, with pictured Bing headlines mixed in (see
    _with_pictures)."""
    lang = news_language(lang)
    return _with_pictures(_plain_headlines(lang), lang)


def _plain_headlines(lang):
    """Kazakh is topped up with Russian when there are few Kazakh headlines; English falls
    back to Russian when its feed is unavailable."""
    if lang == "kk":
        own = _bing("kk")
        # Bing's Kazakh items keep their pictures.
        items = _pick(own["items"], ("image",) + HEADLINE_FIELDS)
        if len(items) >= MIN_LIST:
            return _answer(lang, items, own)
        russian = _google(FALLBACK_LANG)
        return _answer(lang, _top_up(items, russian["items"], MAX_ITEMS), own, russian)

    own = _google(lang)
    if own["available"] or lang == FALLBACK_LANG:
        return _answer(lang, _pick(own["items"], HEADLINE_FIELDS), own)
    russian = _google(FALLBACK_LANG)
    return _answer(lang, _pick(russian["items"], HEADLINE_FIELDS), own, russian)


def _pictured(items, now):
    """Recent headlines that have a picture; one story's picture is shown once."""
    found, seen = [], set()
    for item in items:
        if not item.get("image") or not item.get("published_at"):
            continue
        if now - datetime.fromisoformat(item["published_at"]) > FEATURED_MAX_AGE:
            continue
        if item["image"] in seen:
            continue
        seen.add(item["image"])
        found.append(item)
    return _pick(found[:MAX_FEATURED], FEATURED_FIELDS)


def get_featured(lang="ru"):
    """A few recent headlines with a picture in `lang` for the Overview; topped up with
    Russian ones when the language has fewer than three."""
    lang = news_language(lang)
    now = timezone.now()
    own = _bing(lang)
    items = _pictured(own["items"], now)
    if len(items) >= MIN_FEATURED or lang == FALLBACK_LANG:
        return _answer(lang, items, own)
    russian = _bing(FALLBACK_LANG)
    more = _pictured(russian["items"], now)
    return _answer(lang, _top_up(items, more, MAX_FEATURED), own, russian)


# Yahoo Finance headlines (world markets) -------------------------------------------

YAHOO_SEARCH_URL = "https://query1.finance.yahoo.com/v1/finance/search"
YAHOO_SOURCE = "Yahoo Finance"
# Previews are Yahoo's own 140x140 thumbnails; pictures from any other host are dropped.
YAHOO_THUMB_HOST = "s.yimg.com"
YAHOO_THUMB_TAG = "140x140"
YAHOO_PER_QUERY = 10


def yahoo_search_url(query):
    params = {"q": query, "newsCount": YAHOO_PER_QUERY, "quotesCount": 0}
    return f"{YAHOO_SEARCH_URL}?{urlencode(params)}"


def yahoo_thumbnail(thumbnail):
    """The 140x140 preview on s.yimg.com, over https; None when there is none."""
    resolutions = (
        (thumbnail or {}).get("resolutions") if isinstance(thumbnail, dict) else None
    )
    for picture in resolutions or []:
        if not isinstance(picture, dict) or picture.get("tag") != YAHOO_THUMB_TAG:
            continue
        url = str(picture.get("url") or "").strip()
        parts = urlsplit(url)
        if (
            is_web_link(url)
            and parts.scheme == "https"
            and parts.hostname == YAHOO_THUMB_HOST
        ):
            return url
    return None


def parse_yahoo_search(data):
    """Yahoo search JSON -> headlines with publisher, time, link and a preview if any."""
    body = json.loads(data)
    news = body.get("news") if isinstance(body, dict) else None
    if not isinstance(news, list):
        raise ValueError("no news in Yahoo's answer")
    items = []
    for entry in news:
        if not isinstance(entry, dict):
            continue
        url = str(entry.get("link") or "").strip()
        title = clean_text(str(entry.get("title") or ""))
        if not (is_web_link(url) and title):
            continue
        stamp = entry.get("providerPublishTime")
        published = (
            datetime.fromtimestamp(stamp, UTC).isoformat()
            if isinstance(stamp, int) and stamp > 0
            else None
        )
        items.append(
            {
                "id": hashlib.sha256(url.encode()).hexdigest()[:16],
                "title": title[:300],
                "source": clean_text(str(entry.get("publisher") or ""))[:80]
                or YAHOO_SOURCE,
                "published_at": published,
                "url": url,
                "lang": text_language(title),
                "image": yahoo_thumbnail(entry.get("thumbnail")),
            }
        )
    return items


YAHOO_FIELDS = HEADLINE_FIELDS + ("image",)


def get_yahoo_headlines():
    """World market headlines from Yahoo Finance for the searches in NEWS_YAHOO_QUERIES,
    merged, newest first. In English whatever the app language: Yahoo has no Kazakh or
    Russian edition. Each search is cached on its own, so one failing doesn't empty all.
    """
    queries = [q.strip() for q in settings.NEWS_YAHOO_QUERIES.split(",") if q.strip()]
    if not queries:
        return _answer(
            "en", [], {"available": False, "fetched_at": timezone.now().isoformat()}
        )
    with ThreadPoolExecutor(max_workers=len(queries)) as pool:
        feeds = list(
            pool.map(
                lambda q: _fetch_cached(
                    yahoo_search_url(q), parse_yahoo_search, f"Yahoo Finance news ({q})"
                ),
                queries,
            )
        )
    items, seen = [], set()
    for feed in feeds:
        for item in feed["items"]:
            if item["id"] not in seen:
                seen.add(item["id"])
                items.append(item)
    items.sort(key=lambda i: i["published_at"] or "", reverse=True)
    return _answer("en", _pick(items[:MAX_ITEMS], YAHOO_FIELDS), *feeds)
