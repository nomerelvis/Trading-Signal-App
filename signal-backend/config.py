"""
Which markets the options model covers, and where each one's files live.
Each model reads the options of a fund that tracks the market, and shows the entry/stop/target
on the market's own price (level_tickers = Yahoo symbols tried in order for that price).

XAUUSD keeps the original file names (signal_state.json, latest_signal.json) so your saved history stays valid.
The others use signal_state_<SYMBOL>.json and latest_signal_<SYMBOL>.json.
"""
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent

MODELS = [
    {"symbol": "XAUUSD", "name": "Gold", "underlying": "GLD", "level_tickers": ("XAUUSD=X", "GC=F")},
    {"symbol": "XAGUSD", "name": "Silver", "underlying": "SLV", "level_tickers": ("SI=F",)},
    {"symbol": "US500", "name": "S&P 500", "underlying": "SPY", "level_tickers": ("^GSPC",)},
    {"symbol": "NAS100", "name": "Nasdaq 100", "underlying": "QQQ", "level_tickers": ("^NDX",)},
]


def _suffix(symbol):
    return "" if symbol == "XAUUSD" else f"_{symbol}"


def state_file(symbol):
    return BASE_DIR / f"signal_state{_suffix(symbol)}.json"


def latest_file(symbol):
    return BASE_DIR / f"latest_signal{_suffix(symbol)}.json"