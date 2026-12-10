"""GET /api/markets/ and /api/markets/<id>/history/ with Yahoo mocked: no network."""

import json
from unittest import mock
from urllib.error import URLError

import pytest
from django.core.cache import cache
from rest_framework.test import APIClient

from markets import yahoo
from users.models import User

DAY = 86400
START = 1796083200  # a Monday, 00:00 UTC


def chart(closes, price=None, currency="USD", step=DAY):
    stamps = [START + i * step for i in range(len(closes))]
    return json.dumps(
        {
            "chart": {
                "result": [
                    {
                        "meta": {"currency": currency, "regularMarketPrice": price},
                        "timestamp": stamps,
                        "indicators": {"quote": [{"close": closes}]},
                    }
                ],
                "error": None,
            }
        }
    ).encode()


# What each Yahoo ticker answers in these tests.
ANSWERS = {
    "USDKZT=X": chart([450.0, 455.0, 460.0], 460.0, "KZT"),
    "EURKZT=X": chart([490.0, 495.0, 500.0], 500.0, "KZT"),
    "RUB=X": chart([90.0, 91.0, 92.0], 92.0, "RUB"),
    "CNY=X": chart([7.0, 7.0, 7.2], 7.2, "CNY"),
    "BTC-USD": chart([60000.0, None, 64000.0, 66000.0], 66000.0),
}


def fake_download(symbol, range_, interval):
    if symbol in ANSWERS:
        return ANSWERS[symbol]
    if symbol == "AAPL":
        raise URLError("timed out")
    return chart([10.0, 11.0], 11.0)


@pytest.fixture(autouse=True)
def clear_cache():
    cache.clear()
    yield
    cache.clear()


@pytest.fixture
def api(db):
    client = APIClient()
    client.force_authenticate(
        User.objects.create_user("m@example.test", "a-pass-12345")
    )
    return client


def test_parse_chart_drops_missing_and_bad_closes():
    parsed = yahoo.parse_chart(chart([1.0, None, float("nan"), -3.0, 2.0], 2.5))
    assert parsed["price"] == 2.5
    assert [v for _, v in parsed["points"]] == [1.0, 2.0]


def test_parse_chart_without_result_is_an_error():
    with pytest.raises(ValueError):
        yahoo.parse_chart(
            b'{"chart": {"result": null, "error": {"code": "Not Found"}}}'
        )


def test_overview_groups_prices_changes_and_tenge_values(api):
    with mock.patch.object(yahoo, "_download", side_effect=fake_download):
        body = api.get("/api/markets/").json()

    assert body["available"] is True
    assert body["usd_kzt"] == 460.0
    groups = {g["id"]: {i["id"]: i for i in g["items"]} for g in body["groups"]}
    assert list(groups) == ["fx", "crypto", "kz", "world"]

    usd = groups["fx"]["usd"]
    assert usd["price"] == 460.0 and usd["currency"] == "KZT"
    assert usd["change"] == 5.0 and usd["change_pct"] == pytest.approx(1.1, abs=0.01)
    assert usd["price_kzt"] is None

    # No RUB/KZT pair on Yahoo: worked out through the dollar.
    rub = groups["fx"]["rub"]
    assert rub["currency"] == "KZT"
    assert rub["price"] == pytest.approx(460 / 92, rel=1e-5)
    assert rub["spark"] == pytest.approx([450 / 90, 455 / 91, 460 / 92], rel=1e-5)

    btc = groups["crypto"]["btc"]
    assert btc["spark"] == [60000.0, 64000.0, 66000.0]
    assert btc["price_kzt"] == 66000.0 * 460.0
    assert btc["change_pct"] == pytest.approx(3.12, abs=0.01)

    # A ticker Yahoo doesn't answer is left out; the rest of the page still works.
    assert "aapl" not in groups["world"]
    assert "nvda" in groups["world"]
    # An index is in points: no price in tenge.
    assert groups["world"]["spx"]["index"] is True
    assert groups["world"]["spx"]["price_kzt"] is None
    assert groups["world"]["nvda"]["price_kzt"] == 11.0 * 460.0


def test_overview_is_cached(api):
    with mock.patch.object(yahoo, "_download", side_effect=fake_download) as download:
        api.get("/api/markets/")
        calls = download.call_count
        api.get("/api/markets/")
    assert download.call_count == calls


def test_overview_unavailable_without_the_dollar_rate(api):
    with mock.patch.object(yahoo, "_download", side_effect=URLError("down")):
        body = api.get("/api/markets/").json()
    assert body["available"] is False
    assert body["groups"] == []


def test_overview_serves_the_last_good_copy_when_yahoo_fails(api):
    with mock.patch.object(yahoo, "_download", side_effect=fake_download):
        api.get("/api/markets/")
    cache.delete("markets:overview")
    with mock.patch.object(yahoo, "_download", side_effect=URLError("down")):
        body = api.get("/api/markets/").json()
    assert body["available"] is True
    assert body["stale"] is True
    assert body["usd_kzt"] == 460.0


def test_history_of_one_instrument(api):
    with mock.patch.object(yahoo, "_download", side_effect=fake_download) as download:
        body = api.get("/api/markets/btc/history/?range=1y").json()
    assert download.call_args.args == ("BTC-USD", "1y", "1d")
    assert body["available"] is True
    assert body["currency"] == "USD"
    assert [p["close"] for p in body["points"]] == [60000.0, 64000.0, 66000.0]
    assert body["points"][0]["t"].startswith("2026-")


def test_history_refuses_unknown_instruments_and_ranges(api):
    assert api.get("/api/markets/doge/history/").status_code == 404
    response = api.get("/api/markets/btc/history/?range=10y")
    assert response.status_code == 400
    assert "range" in response.json()


def test_history_unavailable_is_empty_not_an_error(api):
    with mock.patch.object(yahoo, "_download", side_effect=URLError("down")):
        body = api.get("/api/markets/usd/history/?range=5d").json()
    assert body["available"] is False
    assert body["points"] == []


def test_markets_need_login(db):
    assert APIClient().get("/api/markets/").status_code == 401
