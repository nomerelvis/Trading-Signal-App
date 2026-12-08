#FASTAPI app: the routes React calls
"""
SignalWire backend (FastAPI). It only SERVES saved data:
  GET /api/health
  GET /api/ticker            marquee prices + sparklines (cached, refreshed in the background)
  GET /api/candles/{symbol}  OHLC candles for the chart, ?interval=5m|15m|1h&limit=200
  GET /api/assets            the markets on the site, and which have a model signal
  GET /api/signals/{symbol}  latest result written by live_signal.py (XAUUSD, XAGUSD, US500, NAS100)

Run from this folder:   python -m uvicorn main:app --port 8000
"""
import json
import os
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

import auth 
import candles as candles_mod
import config
import db
import ticker

MODEL_SYMBOLS = {m["symbol"] for m in config.MODELS}


@asynccontextmanager
async def lifespan(app: FastAPI):
    db.init_db()                 # create tables if needed, delete expired sessions
    ticker.start_background()
    yield


app = FastAPI(title="SignalWire backend", lifespan=lifespan)

origins = [o.strip() for o in os.getenv(
    "CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",") if o.strip()]
app.add_middleware(CORSMiddleware, allow_origins=origins, allow_methods=["GET", "POST"], allow_headers=["*"])
app.include_router(auth.router)  # /api/auth


@app.get("/api/health")
def health():
    return {"ok": True}


@app.get("/api/ticker")
def get_ticker():
    data = ticker.get_ticker()
    if not data["assets"]:
        ticker.refresh()          # very first request, before the background loop has data
        data = ticker.get_ticker()
    return data


@app.get("/api/candles/{symbol}")
def get_candles(symbol: str, interval: str = "15m", limit: int = 200):
    try:
        candles = candles_mod.get_candles(symbol, interval, max(10, min(limit, 1000)))
    except KeyError:
        raise HTTPException(status_code=404, detail="Unknown symbol.")
    except ValueError:
        raise HTTPException(status_code=400, detail="interval must be 5m, 15m or 1h.")
    return {"symbol": symbol.upper(), "interval": interval, "candles": candles}


@app.get("/api/assets")
def get_assets():
    return [{"symbol": a["symbol"], "name": a["name"], "hasSignal": a["symbol"] in MODEL_SYMBOLS}
            for a in ticker.ASSETS]


@app.get("/api/signals/{symbol}")
def get_signal(symbol: str):
    sym = symbol.upper()
    if sym not in MODEL_SYMBOLS:
        raise HTTPException(status_code=404, detail="No model signal for this asset.")
    try:
        text = config.latest_file(sym).read_text(encoding="utf-8").strip()
        data = json.loads(text) if text else {}
    except FileNotFoundError:
        data = {}
    except (OSError, ValueError):
        raise HTTPException(status_code=500, detail="The signal file is unreadable.")
    if not data:
        return {"status": "not_ready", "message": "The model has not run yet. Run live_signal.py once."}
    return data