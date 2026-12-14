import json
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware


app = FastAPI()
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["*"],
)

BASE_DIR = Path(__file__).resolve().parent.parent
SIGNAL_DIR = BASE_DIR / "signal-backend"
MODELS = (
    {"symbol": "XAUUSD", "name": "Gold", "hasSignal": True},
    {"symbol": "XAGUSD", "name": "Silver", "hasSignal": True},
    {"symbol": "US500", "name": "S&P 500", "hasSignal": True},
    {"symbol": "NAS100", "name": "Nasdaq 100", "hasSignal": True},
)


def latest_signal_file(symbol: str) -> Path:
    suffix = "" if symbol == "XAUUSD" else f"_{symbol}"
    return SIGNAL_DIR / f"latest_signal{suffix}.json"


@app.get("/api/health")
def health():
    return {"ok": True}


@app.get("/api/assets")
def assets():
    return MODELS


@app.get("/api/signals/{symbol}")
def get_signal(symbol: str):
    symbol = symbol.upper()
    if symbol not in {model["symbol"] for model in MODELS}:
        raise HTTPException(status_code=404, detail="No model signal for this asset.")
    try:
        data = json.loads(latest_signal_file(symbol).read_text(encoding="utf-8"))
    except FileNotFoundError:
        return {"status": "not_ready", "message": "The model has not run yet."}
    except (OSError, json.JSONDecodeError):
        raise HTTPException(status_code=500, detail="The signal file is unreadable.")
    return data


@app.get("/api/ticker")
def ticker():
    ticker_assets = []
    for model in MODELS:
        try:
            signal = json.loads(latest_signal_file(model["symbol"]).read_text(encoding="utf-8"))
        except (FileNotFoundError, OSError, json.JSONDecodeError):
            continue
        underlying = signal.get("underlying", {})
        ticker_assets.append({
            "symbol": model["symbol"],
            "price": underlying.get("price"),
            "changePct": 0,
            "decimals": 2,
            "history": [],
            "stale": False,
        })
    return {"assets": ticker_assets}


@app.get("/api/candles/{symbol}")
def candles(symbol: str, interval: str = "15m", limit: int = 200):
    return {"symbol": symbol.upper(), "interval": interval, "candles": []}
