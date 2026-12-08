"""Fetch OHLC candles for the markets shown by the dashboard."""

import yfinance as yf

import ticker

INTERVALS = {"5m", "15m", "1h"}
HISTORY_PERIOD = "60d"


def get_candles(symbol, interval, limit):
    if interval not in INTERVALS:
        raise ValueError("Unsupported candle interval.")

    asset = next((asset for asset in ticker.ASSETS if asset["symbol"] == symbol.upper()), None)
    if asset is None:
        raise KeyError(symbol)

    history = yf.Ticker(asset["yahoo"]).history(
        period=HISTORY_PERIOD,
        interval=interval,
        auto_adjust=False,
    )
    if history.empty:
        return []

    history = history.dropna(subset=["Open", "High", "Low", "Close"]).tail(limit)
    return [
        {
            "time": int(timestamp.timestamp()),
            "open": float(row["Open"]),
            "high": float(row["High"]),
            "low": float(row["Low"]),
            "close": float(row["Close"]),
        }
        for timestamp, row in history.iterrows()
    ]
