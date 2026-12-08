"""Prices from Yahoo Finance's public chart endpoint: currencies against the tenge,
crypto, Kazakh companies and world markets.

Yahoo has no official API and no key: the chart endpoint (query1.finance.yahoo.com/v8)
answers plain requests. It is read on the server, only for the instruments listed below
(the browser can't ask for anything else), and cached, so page loads don't hit Yahoo.
If Yahoo is unreachable the last good copy is served, then "unavailable". Prices can be
delayed; MONETA shows them as they are and gives no advice.

The rouble and the yuan have no direct tenge pair on Yahoo, so they are worked out
through the dollar: RUB/KZT = USD/KZT ÷ USD/RUB.
"""

import json
import logging
import math
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime
from http.client import HTTPException
from urllib.error import URLError
from urllib.parse import quote, urlencode
from urllib.request import Request, urlopen

from django.conf import settings
from django.core.cache import cache
from django.utils import timezone

logger = logging.getLogger(__name__)

CHART_URL = "https://query1.finance.yahoo.com/v8/finance/chart/"
USER_AGENT = "MONETA-markets/1.0"
MAX_BYTES = 2 * 1024 * 1024
FAILURE_CACHE_SECONDS = 120
LAST_GOOD_SECONDS = 24 * 60 * 60
USD_KZT = "USDKZT=X"


# Groups and instruments shown, in order. `id` is MONETA's own name for each, used in the
# API and for the label in the app; `symbol` is Yahoo's ticker.
GROUPS = [
    (
        "fx",
        [
            {"id": "usd", "symbol": "USDKZT=X"},
            {"id": "eur", "symbol": "EURKZT=X"},
            {"id": "rub", "via_usd": "RUB=X"},
            {"id": "cny", "via_usd": "CNY=X"},
        ],
    ),
    (
        "crypto",
        [
            {"id": "btc", "symbol": "BTC-USD"},
            {"id": "eth", "symbol": "ETH-USD"},
            {"id": "sol", "symbol": "SOL-USD"},
            {"id": "xrp", "symbol": "XRP-USD"},
        ],
    ),
    (
        "kz",
        [
            {"id": "kspi", "symbol": "KSPI"},
            {"id": "hsbk", "symbol": "HSBK.IL"},
            {"id": "kap", "symbol": "KAP.IL"},
        ],
    ),
    (
        "world",
        [
            {"id": "spx", "symbol": "^GSPC", "index": True},
            {"id": "nasdaq", "symbol": "^IXIC", "index": True},
            {"id": "aapl", "symbol": "AAPL"},
            {"id": "nvda", "symbol": "NVDA"},
            {"id": "tsla", "symbol": "TSLA"},
            {"id": "gold", "symbol": "GC=F"},
            {"id": "brent", "symbol": "BZ=F"},
        ],
    ),
]
INSTRUMENTS = {
    item["id"]: {**item, "group": group} for group, items in GROUPS for item in items
}

# Range -> Yahoo interval. Hourly for a week, daily up to a year, weekly beyond.
RANGES = {"5d": "1h", "1mo": "1d", "6mo": "1d", "1y": "1d", "5y": "1wk"}
SPARK_RANGE = "1mo"


class MarketsUnavailable(Exception):
    pass


# What a failed or odd download can raise.
FETCH_ERRORS = (OSError, HTTPException, URLError, ValueError, KeyError, TypeError)


def _download(symbol, range_, interval):
    query = urlencode({"range": range_, "interval": interval})
    url = f"{CHART_URL}{quote(symbol, safe='')}?{query}"
    request = Request(url, headers={"User-Agent": USER_AGENT})
    with urlopen(
        request, timeout=settings.MARKETS_TIMEOUT_SECONDS
    ) as response:  # noqa: S310
        data = response.read(MAX_BYTES + 1)
    if len(data) > MAX_BYTES:
        raise ValueError("chart answer is larger than expected")
    return data


def parse_chart(data):
    """Chart JSON -> {"currency", "price", "points": [(unix seconds, close), ...]}.
    Missing and non-finite closes are dropped; prices must be positive."""
    body = json.loads(data)
    result = (body.get("chart") or {}).get("result")
    if not result:
        raise ValueError(f"no chart data: {(body.get('chart') or {}).get('error')}")
    chart = result[0]
    meta = chart.get("meta") or {}
    stamps = chart.get("timestamp") or []
    closes = (((chart.get("indicators") or {}).get("quote") or [{}])[0]).get(
        "close"
    ) or []
    points = []
    for stamp, close in zip(stamps, closes, strict=False):
        if not (isinstance(stamp, int) and isinstance(close, (int, float))):
            continue
        if math.isfinite(close) and close > 0:
            points.append((stamp, float(close)))
    price = meta.get("regularMarketPrice")
    if not (isinstance(price, (int, float)) and math.isfinite(price) and price > 0):
        price = points[-1][1] if points else None
    if price is None:
        raise ValueError("chart has no price")
    currency = str(meta.get("currency") or "")[:3].upper()
    return {"currency": currency, "price": float(price), "points": points}


def _fetch(symbol, range_):
    return parse_chart(_download(symbol, range_, RANGES[range_]))


def _divide(top, bottom):
    """top ÷ bottom, point by point on the timestamps both have (USD/KZT ÷ USD/RUB)."""
    divisors = dict(bottom["points"])
    points = [(t, v / divisors[t]) for t, v in top["points"] if divisors.get(t)]
    return {
        "currency": "KZT",
        "price": top["price"] / bottom["price"],
        "points": points,
    }


def _series(instrument, range_, fetch):
    if instrument.get("via_usd"):
        return _divide(fetch(USD_KZT, range_), fetch(instrument["via_usd"], range_))
    return fetch(instrument["symbol"], range_)


def _round(value):
    # Enough digits for a 0.5 ₸ rouble and a $70,000 bitcoin alike.
    return float(f"{value:.6g}") if abs(value) < 1000 else round(value, 2)


def _change(points, price):
    """Change against the previous close: the last point before today's."""
    if len(points) < 2:
        return None, None
    previous = points[-2][1]
    if not previous:
        return None, None
    change = price - previous
    return _round(change), round(change / previous * 100, 2)


def _summary(instrument, series, usd_kzt):
    price = series["price"]
    change, change_pct = _change(series["points"], price)
    currency = series["currency"]
    # An index is in points, not dollars: it has no price in tenge.
    in_dollars = currency == "USD" and not instrument.get("index")
    return {
        "id": instrument["id"],
        "symbol": instrument.get("symbol") or f"{instrument['id'].upper()}KZT",
        "currency": currency,
        "price": _round(price),
        "change": change,
        "change_pct": change_pct,
        # What it is in tenge, for anything priced in dollars.
        "price_kzt": round(price * usd_kzt, 2) if in_dollars and usd_kzt else None,
        "index": bool(instrument.get("index")),
        "spark": [_round(v) for _, v in series["points"][-40:]],
    }


def _cached(key, build, seconds):
    """Cached result; a failure serves the last good copy, then "unavailable"."""
    found = cache.get(key)
    if found is not None:
        # A recent failure is remembered as a marker, so Yahoo isn't asked on every load.
        return None if found.get("unavailable") else found
    try:
        result = {
            **build(),
            "available": True,
            "fetched_at": timezone.now().isoformat(),
        }
    except (*FETCH_ERRORS, MarketsUnavailable) as exc:
        logger.warning("markets unavailable (%s): %s", key, exc)
        last = cache.get(key + ":last")
        result = {**last, "stale": True} if last else None
        cache.set(key, result or {"unavailable": True}, FAILURE_CACHE_SECONDS)
        return result
    cache.set(key, result, settings.MARKETS_CACHE_SECONDS)
    cache.set(key + ":last", result, LAST_GOOD_SECONDS)
    return result


def get_overview():
    """Every instrument with its price, change and a month's sparkline, by group."""

    def build():
        downloads = {}

        def fetch(symbol, range_):
            return downloads[symbol]

        symbols = {USD_KZT}
        for item in INSTRUMENTS.values():
            symbols.add(item.get("symbol") or item["via_usd"])
        symbols.discard(None)
        with ThreadPoolExecutor(max_workers=8) as pool:
            results = dict(
                zip(
                    symbols,
                    pool.map(lambda s: _safe_fetch(s, SPARK_RANGE), symbols),
                    strict=True,
                )
            )
        downloads = {s: r for s, r in results.items() if r is not None}
        if USD_KZT not in downloads:
            raise MarketsUnavailable("no USD/KZT rate")
        usd_kzt = downloads[USD_KZT]["price"]
        groups = []
        for group, items in GROUPS:
            rows = []
            for item in items:
                instrument = INSTRUMENTS[item["id"]]
                needed = [instrument.get("symbol") or instrument["via_usd"]]
                if instrument.get("via_usd"):
                    needed.append(USD_KZT)
                if all(s in downloads for s in needed):
                    series = _series(instrument, SPARK_RANGE, fetch)
                    rows.append(_summary(instrument, series, usd_kzt))
            groups.append({"id": group, "items": rows})
        return {"usd_kzt": _round(usd_kzt), "groups": groups}

    return (
        _cached("markets:overview", build, settings.MARKETS_CACHE_SECONDS)
        or _unavailable()
    )


def _safe_fetch(symbol, range_):
    # One missing ticker must not take the whole page down.
    try:
        return _fetch(symbol, range_)
    except FETCH_ERRORS as exc:
        logger.warning("markets: %s unavailable: %s", symbol, exc)
        return None


def get_history(instrument_id, range_):
    """Closing prices of one instrument over a range, for the large chart."""
    instrument = INSTRUMENTS[instrument_id]

    def build():
        series = _series(instrument, range_, _fetch)
        return {
            "id": instrument_id,
            "range": range_,
            "currency": series["currency"],
            "points": [
                {"t": datetime.fromtimestamp(t, UTC).isoformat(), "close": _round(v)}
                for t, v in series["points"]
            ],
        }

    key = f"markets:history:{instrument_id}:{range_}"
    result = _cached(key, build, settings.MARKETS_CACHE_SECONDS)
    if not result:
        return {
            "id": instrument_id,
            "range": range_,
            "currency": "",
            "points": [],
            "available": False,
            "fetched_at": timezone.now().isoformat(),
        }
    return result


def _unavailable():
    return {
        "usd_kzt": None,
        "groups": [],
        "available": False,
        "fetched_at": timezone.now().isoformat(),
    }
