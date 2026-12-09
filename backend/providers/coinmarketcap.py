
import os
import time
import httpx

from backend.config import settings


BASE_URL = "https://pro-api.coinmarketcap.com"

CACHE = {}
CACHE_TTL = 300


async def cmc_get(path: str, params: dict | None = None):
    params = params or {}

    api_key = (
        os.getenv("COINMARKETCAP_API_KEY")
        or os.getenv("CMC_API_KEY")
    )

    if not api_key:
        raise RuntimeError("CoinMarketCap API key missing")

    cache_key = (
        path,
        tuple(sorted(params.items())),
    )

    cached = CACHE.get(cache_key)

    if cached:
        timestamp, data = cached

        if time.monotonic() - timestamp < CACHE_TTL:
            return data

    async with httpx.AsyncClient(timeout=20) as client:
        response = await client.get(
            f"{BASE_URL}{path}",
            params=params,
            headers={
                "X-CMC_PRO_API_KEY": api_key,
                "Accept": "application/json",
            },
        )

        response.raise_for_status()
        payload = response.json()

    status = payload.get("status", {})

    if status.get("error_code"):
        raise RuntimeError(
            status.get("error_message", "CoinMarketCap error")
        )

    data = payload["data"]

    if len(CACHE) >= 128:
        CACHE.pop(next(iter(CACHE)))

    CACHE[cache_key] = (
        time.monotonic(),
        data,
    )

    return data


async def global_metrics():
    return await cmc_get(
        "/v1/global-metrics/quotes/latest",
        {"convert": "USD"},
    )


async def coin_quotes(symbols: list[str]):
    return await cmc_get(
        "/v1/cryptocurrency/quotes/latest",
        {
            "symbol": ",".join(symbols),
            "convert": "USD",
        },
    )


async def coin_metadata(symbol: str):
    return await cmc_get(
        "/v2/cryptocurrency/info",
        {"symbol": symbol},
    )


async def market_listings(limit: int = 200):
    return await cmc_get(
        "/v1/cryptocurrency/listings/latest",
        {
            "limit": limit,
            "convert": "USD",
        },
    )
