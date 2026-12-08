"""
Market prices + sparkline history for the SignalWire marquee.

Source order for every asset:
  1. Twelve Data (needs TWELVE_DATA_KEY in .env) - one request covers all its symbols
  2. Yahoo Finance via yfinance (no key) - fallback, and the only source for US30

Results are cached in memory and refreshed in the background, so visitors never trigger a fetch
and the Twelve Data free plan (800 credits/day) is not used up.

changePct = change from the first to the last point of the sparkline window.
"""
import os
import threading
import time
from datetime import date, datetime, timezone
from pathlib import Path

import requests
import yfinance as yf

try:
    from dotenv import load_dotenv
    load_dotenv(Path(__file__).resolve().parent / ".env")
except ImportError:
    pass

# ============================ SETTINGS ============================
CACHE_MINUTES = float(os.getenv("TICKER_CACHE_MINUTES", "15"))
POINTS = 24                    # sparkline points per asset
INTERVAL = "1h"                # candle size
CREDIT_LIMIT = 700             # stop calling Twelve Data after this many credits per day (free plan = 800)
TWELVE_URL = "https://api.twelvedata.com/time_series"

# symbol = what React shows; twelve = Twelve Data symbol (None = skip it); yahoo = Yahoo symbol
ASSETS = [
    {"symbol": "XAUUSD", "name": "Gold", "twelve": "XAU/USD", "yahoo": "XAUUSD=X", "decimals": 2},
    {"symbol": "XAGUSD", "name": "Silver", "twelve": "XAG/USD", "yahoo": "SI=F", "decimals": 3},
    {"symbol": "US500", "name": "S&P 500", "twelve": None, "yahoo": "^GSPC", "decimals": 1},
    {"symbol": "NAS100", "name": "Nasdaq 100", "twelve": None, "yahoo": "^NDX", "decimals": 1},
]
# To add more markets to the marquee later, add a line here (they only get a chart and price, no model signal).
# ==================================================================

_refresh_lock = threading.Lock()
_data_lock = threading.Lock()
_cache = {"updatedAt": None, "assets": {}}
_credits = {"day": None, "used": 0}
_thread_started = False


def _credits_left():
    today = date.today()
    if _credits["day"] != today:
        _credits["day"], _credits["used"] = today, 0
    return CREDIT_LIMIT - _credits["used"]


def fetch_twelve(assets):
    """Returns {our_symbol: [closes oldest->newest]} for the assets Twelve Data could serve."""
    key = os.getenv("TWELVE_DATA_KEY")
    if not key or not assets or _credits_left() < len(assets):
        return {}
    params = {
        "symbol": ",".join(a["twelve"] for a in assets),
        "interval": INTERVAL,
        "outputsize": POINTS,
        "apikey": key,
    }
    r = requests.get(TWELVE_URL, params=params, timeout=20)
    _credits["used"] += len(assets)          # 1 credit per symbol
    data = r.json()
    if not isinstance(data, dict):
        return {}
    if "values" in data or ("code" in data and "status" in data):
        # single-symbol shape, or a whole-request error such as a bad key
        data = {assets[0]["twelve"]: data} if len(assets) == 1 else {}
    out = {}
    for a in assets:
        block = data.get(a["twelve"])
        if not isinstance(block, dict) or block.get("status") == "error" or not block.get("values"):
            continue                          # e.g. the free plan does not include this symbol
        try:
            out[a["symbol"]] = [float(v["close"]) for v in reversed(block["values"])]
        except (KeyError, TypeError, ValueError):
            continue
    return out


def fetch_yahoo(asset):
    h = yf.Ticker(asset["yahoo"]).history(period="5d", interval=INTERVAL)["Close"].dropna()
    return [float(x) for x in h.tail(POINTS)]


def _build(asset, closes, source, stale=False):
    first, last = closes[0], closes[-1]
    return {
        "symbol": asset["symbol"],
        "name": asset["name"],
        "price": round(last, asset["decimals"]),
        "changePct": round((last / first - 1) * 100, 3) if first else 0.0,
        "history": [round(c, asset["decimals"]) for c in closes],
        "decimals": asset["decimals"],
        "source": source,
        "stale": stale,
    }


def refresh():
    """Fetch everything once and update the cache. Safe to call from several threads."""
    with _refresh_lock:
        old = dict(_cache["assets"])
        try:
            got = fetch_twelve([a for a in ASSETS if a["twelve"]])
        except Exception as exc:
            print("Twelve Data failed:", exc)
            got = {}
        new = {}
        for a in ASSETS:
            closes, source = got.get(a["symbol"]), "twelvedata"
            if not closes:
                try:
                    closes, source = fetch_yahoo(a), "yahoo"
                except Exception as exc:
                    print(f"Yahoo failed for {a['symbol']}:", exc)
                    closes = None
            if closes and len(closes) >= 2:
                new[a["symbol"]] = _build(a, closes, source)
            elif a["symbol"] in old:
                new[a["symbol"]] = {**old[a["symbol"]], "stale": True}   # keep last good value, flagged
        with _data_lock:
            _cache["assets"] = new
            _cache["updatedAt"] = datetime.now(timezone.utc).isoformat(timespec="seconds")


def get_ticker():
    with _data_lock:
        ordered = [_cache["assets"][a["symbol"]] for a in ASSETS if a["symbol"] in _cache["assets"]]
        return {"updatedAt": _cache["updatedAt"], "assets": ordered}


def _loop():
    while True:
        try:
            refresh()
        except Exception as exc:
            print("ticker refresh error:", exc)
        time.sleep(CACHE_MINUTES * 60)


def start_background():
    global _thread_started
    if not _thread_started:
        _thread_started = True
        threading.Thread(target=_loop, daemon=True).start()