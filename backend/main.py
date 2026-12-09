
import os
import time
import requests

from pathlib import Path
from typing import Dict, List, Optional, Literal

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from dotenv import load_dotenv


# ---------------- Environment ----------------

BASE_DIR = Path(__file__).resolve().parent

load_dotenv(BASE_DIR / ".env")
load_dotenv(BASE_DIR.parent / ".env")


# ---------------- Backend imports ----------------

from backend.api.research import router as research_router
from backend.api.market import router as market_router

import backend.capabilities.strategy
import backend.capabilities.market
import backend.capabilities.news
import backend.capabilities.whitepapers
import backend.capabilities.sentiment

# ---------------- Application ----------------

app = FastAPI(
    title="EasyStocks API",
    version="2.0.0",
)


# ---------------- CORS ----------------

ALLOWED_ORIGINS = os.getenv("ALLOWED_ORIGINS", "").strip()

if ALLOWED_ORIGINS:
    origins = [
        origin.strip().rstrip("/")
        for origin in ALLOWED_ORIGINS.split(",")
        if origin.strip()
    ]
else:
    origins = [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ---------------- CoinMarketCap ----------------

BASE_URL = "https://pro-api.coinmarketcap.com"

API_KEY = (
    os.getenv("COINMARKETCAP_API_KEY")
    or os.getenv("CMC_API_KEY")
    or ""
).strip()

CURRENCY = os.getenv("CMC_CURRENCY", "USD")

# ---------------- API Routers ----------------

app.include_router(research_router)
app.include_router(market_router)


# ---------------- Startup diagnostics ----------------

print("[EasyStocks] Configuration loaded")
print("[EasyStocks] CoinMarketCap configured:", bool(API_KEY))
print("[EasyStocks] LLM configured:", bool(os.getenv("LLM_API_KEY")))
print("[EasyStocks] LLM model:", os.getenv("LLM_MODEL", "Not configured"))


def cmc_headers():
    if not API_KEY:
        raise HTTPException(status_code=500, detail="Missing COINMARKETCAP_API_KEY in environment")
    return {"X-CMC_PRO_API_KEY": API_KEY}


# ---------------- Health / Debug ----------------
@app.get("/api/health")
def health():
    return {"ok": True}

@app.get("/api/info")
def info():
    # Helpful for verifying Render env + CORS config (no secrets exposed)
    return {
        "ok": True,
        "currency_default": CURRENCY,
        "cors_origins": origins,
        "has_cmc_key": bool(API_KEY),
    }


# ---------------- Metrics ----------------
@app.get("/api/global")
def global_metrics(convert: str = None):
    currency = convert or CURRENCY
    url = f"{BASE_URL}/v1/global-metrics/quotes/latest?convert={currency}"

    r = requests.get(url, headers=cmc_headers(), timeout=20)
    if r.status_code != 200:
        raise HTTPException(status_code=r.status_code, detail=r.text)

    results = r.json()
    data = results.get("data", {})
    quote = data.get("quote", {}).get(currency, {})

    return {
        "currency": currency,
        "btc_dominance": data.get("btc_dominance"),
        "eth_dominance": data.get("eth_dominance"),
        "total_market_cap": quote.get("total_market_cap"),
        "total_volume_24h": quote.get("total_volume_24h"),
        "last_updated": quote.get("last_updated") or data.get("last_updated"),
    }


@app.get("/api/listings")
def listings_latest(limit: int = 300, convert: str = None):
    currency = convert or CURRENCY
    url = f"{BASE_URL}/v1/cryptocurrency/listings/latest?convert={currency}&limit={limit}"

    r = requests.get(url, headers=cmc_headers(), timeout=20)
    if r.status_code != 200:
        raise HTTPException(status_code=r.status_code, detail=r.text)

    return r.json()


def _fetch_quotes(symbols: List[str], currency: str) -> Dict[str, dict]:
    sym_str = ",".join(sorted({s.upper().strip() for s in symbols if s and s.strip()}))
    if not sym_str:
        return {}

    url = f"{BASE_URL}/v1/cryptocurrency/quotes/latest?convert={currency}&symbol={sym_str}"

    try:
        r = requests.get(url, headers=cmc_headers(), timeout=20)
    except requests.RequestException as e:
        raise HTTPException(status_code=502, detail=f"CMC request failed: {e}")

    if r.status_code != 200:
        try:
            payload = r.json()
            msg = payload.get("status", {}).get("error_message") or payload.get("message") or r.text
        except Exception:
            msg = r.text
        raise HTTPException(status_code=r.status_code, detail=msg)

    try:
        payload = r.json()
    except Exception:
        raise HTTPException(status_code=502, detail="CMC returned non-JSON response")

    data = payload.get("data")

    if not isinstance(data, dict):
        raise HTTPException(
            status_code=502,
            detail=f"Unexpected CMC response shape. data_type={type(data).__name__}",
        )

    return {k.upper(): v for k, v in data.items()}


@app.get("/api/quote")
def quote_latest(symbol: str, convert: str = None):
    currency = convert or CURRENCY
    symbol = (symbol or "").upper().strip()
    if not symbol:
        raise HTTPException(status_code=400, detail="symbol is required")

    data = _fetch_quotes([symbol], currency)
    if symbol not in data:
        raise HTTPException(status_code=404, detail=f"No quote for {symbol}")

    q = data[symbol]
    quote = q.get("quote", {}).get(currency, {})

    return {
        "symbol": symbol,
        "name": q.get("name"),
        "currency": currency,
        "price": quote.get("price"),
        "percent_change_24h": quote.get("percent_change_24h"),
        "market_cap": quote.get("market_cap"),
        "last_updated": quote.get("last_updated"),
    }


@app.get("/api/quotes")
def quotes_latest(symbols: str, convert: str = None):
    """
    symbols: comma-separated list e.g. BTC,ETH,SOL
    """
    currency = convert or CURRENCY
    syms = [s.strip().upper() for s in (symbols or "").split(",") if s.strip()]
    if not syms:
        raise HTTPException(status_code=400, detail="symbols is required (comma-separated)")

    data = _fetch_quotes(syms, currency)

    out = []
    for s in syms:
        q = data.get(s)
        if not q:
            continue
        quote = q.get("quote", {}).get(currency, {})
        out.append(
            {
                "symbol": s,
                "name": q.get("name"),
                "currency": currency,
                "price": quote.get("price"),
                "percent_change_24h": quote.get("percent_change_24h"),
                "market_cap": quote.get("market_cap"),
                "last_updated": quote.get("last_updated"),
            }
        )

    return {"currency": currency, "data": out}