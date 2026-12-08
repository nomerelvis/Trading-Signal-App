#my GoldFinalLIVE.Py file which ive renamed it as live_signal.py
"""
Daily options-imbalance signals for the markets listed in config.py (gold, silver, S&P 500, Nasdaq 100),
using FREE data (yfinance).This script Runs once a day AFTER the US close (about 11 pm Nairobi time), e.g. from Windows Task Scheduler.

    python live_signal.py             # all markets
    python live_signal.py XAGUSD      # just one

Rules: call/put dollar-delta imbalance (|delta| >= DELTA_MIN) + IV percentile + call-put skew filter.
yfinance has no greeks, so delta is computed with Black-Scholes from each contract's IV.
An optional fixed dollar stop replaces the 3-sigma stop distance; take-profit remains based on 3-sigma volatility.

The settings below were set up for GLD. The same values are applied to SLV, SPY and QQQ, so check each market on its own.
Each market keeps its own history (see config.py). Do not delete the signal_state*.json files.
Email: put SMTP_APP_PASSWORD (a Gmail App Password) in .env to get alerts. Optional.
The model can produce preliminary signals once it has at least one saved prior day.
Signals remain preliminary until MIN_IV_DAYS saved trading days are available.
"""
import json
import math
import os
import smtplib
import ssl
import sys
import time
from datetime import date, datetime, timezone
from email.message import EmailMessage
from pathlib import Path

import numpy as np
import yfinance as yf

from config import MODELS, latest_file, state_file

BASE_DIR = Path(__file__).resolve().parent
try:
    from dotenv import load_dotenv
    load_dotenv(BASE_DIR / ".env")
except ImportError:
    pass

# ============a================ SETTINGS (shared by all markets) ============================
DELTA_MIN = 0.3
IV_LOOKBACK = 60
IV_HIGH_PCT = 0.5
IV_RULE = "high_breakout"      # or "low_breakout"
X_MODE = "change"              # or "level"
X_LOOKBACK = 60
USE_SKEW_FILTER = True         # skew = call IV - put IV; buys need skew > 0, sells skew < 0
MIN_IV_DAYS = 20               # preferred history for a fully warmed signal
MAX_DTE = 45                   # use expiries up to this many days out
STRIKES_AROUND = 15            # strikes each side of at-the-money
RISK_FREE = 0.04               # used only for Black-Scholes delta
VOL_DECAY = 0.94               # EWMA volatility for the stop distance
STOP_SD = 3.0
RISK_REWARD = 2.0
FIX_STOP_DOLLARS = 8.0  # fixed stop distance in $ per share of the underlying; 0 = disabled (old 3-sigma stop)
# When enabled, this replaces the 3-sigma stop entirely; take-profit still uses the 3-sigma distance.
GAUGE_FULL_SIG = 0.5           # imbalance change at which the website gauge reaches its end (0 or 100)
PAUSE_BETWEEN_MARKETS = 3      # seconds, to be gentle with Yahoo

SHOW_LEVELS = True             # also compute entry/stop/target on the market's own price
LEVEL_PRICE_OVERRIDES = {}     # e.g. {"XAUUSD": 4124.20} to use your broker's price instead of Yahoo's

ALERT_EMAIL = "elviskanyugi1@gmail.com"
SMTP_USER = os.getenv("SMTP_USER", ALERT_EMAIL)
SMTP_PASS = os.getenv("SMTP_APP_PASSWORD")   # never hard-code this
# ==========================================================================================


def clean(obj):
    """Make a value JSON-safe: NaN/inf become null (browsers cannot parse NaN)."""
    if isinstance(obj, dict):
        return {k: clean(v) for k, v in obj.items()}
    if isinstance(obj, (list, tuple)):
        return [clean(v) for v in obj]
    if isinstance(obj, (np.floating, np.integer)):
        obj = obj.item()
    if isinstance(obj, float) and not math.isfinite(obj):
        return None
    return obj


def write_json(path, obj):
    tmp = path.with_name(path.name + ".tmp")
    tmp.write_text(json.dumps(clean(obj), indent=2, allow_nan=False), encoding="utf-8")
    tmp.replace(path)          # atomic: the website never reads a half-written file


def read_json(path):
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
        return data if isinstance(data, dict) else {}
    except (OSError, ValueError):
        return {}


def norm_cdf(x):
    return 0.5 * (1.0 + math.erf(x / math.sqrt(2.0)))


def bs_delta(spot, strike, t_years, sigma, is_call):
    d1 = (math.log(spot / strike) + (RISK_FREE + 0.5 * sigma ** 2) * t_years) / (sigma * math.sqrt(t_years))
    return norm_cdf(d1) if is_call else norm_cdf(d1) - 1.0


def decide_direction(sig, iv_pct, skew):
    if sig == 0:
        return 0
    imbalance_dir = 1 if sig > 0 else -1
    high_iv = iv_pct >= IV_HIGH_PCT
    breakout = high_iv if IV_RULE == "high_breakout" else (not high_iv)
    direction = imbalance_dir if breakout else -imbalance_dir
    if USE_SKEW_FILTER:
        if direction > 0 and not skew > 0:
            return 0
        if direction < 0 and not skew < 0:
            return 0
    return direction


def fetch_snapshot(underlying):
    """Returns (snapshot date, spot, p_call, p_put, iv_level, skew, closes) for one fund's options."""
    tk = yf.Ticker(underlying)
    closes = tk.history(period="6mo")["Close"].dropna()
    if closes.empty:
        raise SystemExit(f"No price data returned for {underlying}. Try again later.")
    spot = float(closes.iloc[-1])
    snap_date = closes.index[-1].date()

    p_call = p_put = 0.0
    iv_cs = iv_cw = iv_ps = iv_pw = 0.0
    n_used = tried = failed = 0
    for exp in tk.options:
        dte = (date.fromisoformat(exp) - snap_date).days
        if dte < 0 or dte > MAX_DTE:
            continue
        t_years = max(dte, 0.5) / 365.0
        tried += 1
        try:
            chain = tk.option_chain(exp)
        except Exception as exc:
            failed += 1
            print(f"  skipped expiry {exp}: {exc}")
            continue
        for df, is_call in ((chain.calls, True), (chain.puts, False)):
            if df.empty:
                continue
            strikes = sorted(df["strike"].unique())
            i = int(np.argmin([abs(k - spot) for k in strikes]))
            keep = set(strikes[max(0, i - STRIKES_AROUND): i + STRIKES_AROUND + 1])
            for row in df.itertuples():
                if row.strike not in keep:
                    continue
                oi = row.openInterest if row.openInterest == row.openInterest else 0
                if not oi or oi <= 0:
                    oi = row.volume if row.volume == row.volume and row.volume else 0
                iv = row.impliedVolatility
                if oi <= 0 or not iv == iv or iv < 0.01:
                    continue
                delta = bs_delta(spot, float(row.strike), t_years, float(iv), is_call)
                if abs(delta) < DELTA_MIN:
                    continue
                n_used += 1
                dollar_delta = delta * float(oi) * 100 * spot
                if is_call:
                    p_call += dollar_delta
                    iv_cs += float(iv) * oi
                    iv_cw += oi
                else:
                    p_put += dollar_delta
                    iv_ps += float(iv) * oi
                    iv_pw += oi
    if tried and failed * 2 > tried:
        raise SystemExit(f"{failed} of {tried} option expiries failed for {underlying} (Yahoo may be rate-limiting). Try again later.")
    if n_used == 0:
        raise SystemExit(f"No usable option contracts for {underlying} (Yahoo data empty or market data not updated yet).")
    iv_w = iv_cw + iv_pw
    iv_level = (iv_cs + iv_ps) / iv_w
    skew = (iv_cs / iv_cw - iv_ps / iv_pw) if iv_cw > 0 and iv_pw > 0 else float("nan")
    return snap_date, spot, p_call, p_put, iv_level, skew, closes


def gauge(direction, sig):
    """0-100 display scale for the website gauge: 50 = neutral/flat, toward 100 = stronger BUY, toward 0 = stronger SELL.
    It is a display scale built from the size of the imbalance change, NOT a probability or an accuracy figure."""
    if direction == 0:
        strength = 50.0
    else:
        strength = 50.0 + direction * 50.0 * min(1.0, abs(sig) / GAUGE_FULL_SIG)
    if strength < 20:
        label = "Strong Sell"
    elif strength < 40:
        label = "Sell"
    elif strength <= 60:
        label = "Neutral"
    elif strength <= 80:
        label = "Buy"
    else:
        label = "Strong Buy"
    return round(strength), label


def stop_fraction(closes):
    var = None
    for r in closes.pct_change().dropna().tail(60):
        var = r * r if var is None else VOL_DECAY * var + (1 - VOL_DECAY) * r * r
    return max(STOP_SD * var ** 0.5, 0.003) if var else 0.01


def fetch_level_price(model):
    """Latest price of the market itself (gold per ounce, S&P 500 index, ...). Returns (price, source) or (None, reason)."""
    override = LEVEL_PRICE_OVERRIDES.get(model["symbol"])
    if override:
        return float(override), "your override"
    for t in model["level_tickers"]:
        try:
            h = yf.Ticker(t).history(period="5d")["Close"].dropna()
            if not h.empty:
                return float(h.iloc[-1]), t
        except Exception:
            continue
    return None, "price unavailable from Yahoo"


def load_state(path):
    """Missing or empty file -> fresh state. A corrupt file stops the run instead of wiping your history."""
    if not path.exists():
        return {"days": {}, "signals": {}}
    text = path.read_text(encoding="utf-8").strip()
    if not text:
        return {"days": {}, "signals": {}}
    try:
        state = json.loads(text)
    except ValueError:
        raise SystemExit(f"{path.name} is corrupted. Fix it or restore a backup (do not delete it blindly).")
    if not isinstance(state, dict):
        raise SystemExit(f"{path.name} has an unexpected format.")
    state.setdefault("days", {})
    state.setdefault("signals", {})
    return state


def send_email(subject, body):
    if not SMTP_PASS:
        print("(email skipped: SMTP_APP_PASSWORD not set)")
        return
    msg = EmailMessage()
    msg["From"], msg["To"], msg["Subject"] = SMTP_USER, ALERT_EMAIL, subject
    msg.set_content(body)
    with smtplib.SMTP_SSL("smtp.gmail.com", 465, context=ssl.create_default_context()) as s:
        s.login(SMTP_USER, SMTP_PASS)
        s.send_message(msg)
    print("Email sent to", ALERT_EMAIL)


def record_error(model, message):
    """Keep the last good result for this market, just flag that today's run failed."""
    path = latest_file(model["symbol"])
    latest = read_json(path)
    latest["lastError"] = message
    latest["lastErrorAt"] = datetime.now(timezone.utc).isoformat(timespec="seconds")
    write_json(path, latest)


def run_model(model):
    symbol, underlying = model["symbol"], model["underlying"]
    now = datetime.now(timezone.utc).isoformat(timespec="seconds")
    snap_date, spot, p_call, p_put, iv_level, skew, closes = fetch_snapshot(underlying)

    day = snap_date.isoformat()
    state = load_state(state_file(symbol))
    prior_dates = sorted(d for d in state["days"] if d < day)
    prior = [state["days"][d] for d in prior_dates]

    gross = abs(p_call) + abs(p_put)
    depth = float(np.median([p["gross"] for p in prior[-59:]] + [gross]))
    x = (p_call + p_put) / depth

    # save today's snapshot (re-running the same day just overwrites it)
    state["days"][day] = {"x": x, "iv": iv_level, "gross": gross, "spot": spot}

    print(f"{day}  {underlying} spot={spot:.2f}  imbalance x={x:.3f}  IV={iv_level:.3f}  skew={skew:.4f}")

    result = {
        "asset": symbol, "name": model["name"], "model": f"{underlying} options imbalance",
        "asOf": day, "updatedAt": now, "status": "warmup",
        "warmupDays": len(prior), "needDays": MIN_IV_DAYS,
        "preliminary": bool(prior) and len(prior) < MIN_IV_DAYS,
        "direction": None, "strength": None, "gaugeLabel": None,
        "underlying": {"symbol": underlying, "price": spot},
        "imbalance": x, "iv": iv_level, "skew": skew,
    }

    if not prior:
        print(f"WARM-UP: {len(prior)}/{MIN_IV_DAYS} days saved. Keep running daily; no signal yet.")
    elif USE_SKEW_FILTER and skew != skew:
        result["status"] = "no_signal"
        result["message"] = "Skew unavailable today (one side has no IV data)."
        print("Skew unavailable today (one side has no IV data): no signal.")
    else:
        if result["preliminary"]:
            print(f"PRELIMINARY: using {len(prior)}/{MIN_IV_DAYS} saved days.")
        iv_pct = float(np.mean(np.array([p["iv"] for p in prior[-IV_LOOKBACK:]]) < iv_level))
        if X_MODE == "change":
            sig = x - prior[-1]["x"]
        else:
            sig = x - float(np.mean([p["x"] for p in prior[-X_LOOKBACK:]]))
        direction = decide_direction(sig, iv_pct, skew)
        label = {1: "BUY", -1: "SELL", 0: "FLAT"}[direction]
        sigma_pct = stop_fraction(closes)
        if FIX_STOP_DOLLARS > 0 and spot > 0:
            stop_pct = FIX_STOP_DOLLARS / spot
        else:
            stop_pct = sigma_pct
        target_pct = RISK_REWARD * sigma_pct
        strength, gauge_label = gauge(direction, sig)
        msg = f"{symbol} SIGNAL: {label}   (sig={sig:.3f}, iv_percentile={iv_pct:.2f})"
        result.update({"status": "ok", "direction": label, "signal": sig, "ivPercentile": iv_pct,
                       "strength": strength, "gaugeLabel": gauge_label})

        if direction != 0:
            stop = spot * (1 - direction * stop_pct)
            target = spot * (1 + direction * target_pct)
            result["underlying"].update({"entry": spot, "stop": stop, "target": target})
            result["stopPct"] = stop_pct * 100
            result["riskReward"] = round(target_pct / stop_pct, 2)
            msg += f"\n{underlying}: Entry ~{spot:.2f}  Stop {stop:.2f}  Target {target:.2f}  (1:{target_pct / stop_pct:.2f}, stop {stop_pct * 100:.2f}% away)"
            if SHOW_LEVELS:
                price, src = fetch_level_price(model)
                if price:
                    l_stop = price * (1 - direction * stop_pct)
                    l_target = price * (1 + direction * target_pct)
                    result["levels"] = {"entry": price, "stop": l_stop, "target": l_target, "priceSource": src}
                    msg += (f"\n{symbol}: Entry ~{price:.2f}  Stop {l_stop:.2f}  Target {l_target:.2f}  "
                            f"(same % distances; price from {src}, re-check against your broker's live price)")
                else:
                    msg += f"\n{symbol}: levels not shown ({src}). Set LEVEL_PRICE_OVERRIDES to your broker's price."
        print(msg)

        prev_days = sorted(d for d in state["signals"] if d < day)
        prev = state["signals"][prev_days[-1]] if prev_days else None
        state["signals"][day] = direction
        if prev is not None and prev != direction:
            send_email(f"{symbol} signal changed to {label}", f"{day}\n{msg}")

    write_json(state_file(symbol), state)
    write_json(latest_file(symbol), result)


def main():
    wanted = {a.upper() for a in sys.argv[1:]}
    models = [m for m in MODELS if not wanted or m["symbol"] in wanted]
    if not models:
        raise SystemExit("Unknown market. Choose from: " + ", ".join(m["symbol"] for m in MODELS))
    failures = 0
    for i, model in enumerate(models):
        if i:
            time.sleep(PAUSE_BETWEEN_MARKETS)
        print(f"\n=== {model['symbol']} ({model['name']}, options on {model['underlying']}) ===")
        try:
            run_model(model)
        except (SystemExit, Exception) as exc:        # one market failing must not stop the others
            failures += 1
            message = str(exc) or repr(exc)
            print("FAILED:", message)
            try:
                record_error(model, message)
            except Exception as write_exc:
                print("(could not record the error:", write_exc, ")")
    if failures:
        raise SystemExit(f"{failures} market(s) failed.")


if __name__ == "__main__":
    main()