
from datetime import datetime, timezone
from typing import Literal

from pydantic import BaseModel, Field

from backend.capabilities.registry import registry
from backend.providers.coinmarketcap import (
    global_metrics,
    coin_quotes,
    coin_metadata,
    market_listings,
)


# -----------------------------------------
# Helpers
# -----------------------------------------

def source(title, url):
    return {
        "title": title,
        "url": url,
        "retrieved_at": datetime.now(
            timezone.utc
        ).isoformat(),
    }


def normalize_coin(coin):
    quote = coin.get("quote", {}).get("USD", {})

    return {
        "id": coin.get("id"),
        "name": coin.get("name"),
        "symbol": coin.get("symbol"),
        "rank": coin.get("cmc_rank"),
        "price_usd": quote.get("price"),
        "market_cap_usd": quote.get("market_cap"),
        "volume_24h_usd": quote.get("volume_24h"),
        "change_1h": quote.get("percent_change_1h"),
        "change_24h": quote.get("percent_change_24h"),
        "change_7d": quote.get("percent_change_7d"),
        "change_30d": quote.get("percent_change_30d"),
        "circulating_supply": coin.get("circulating_supply"),
        "total_supply": coin.get("total_supply"),
        "max_supply": coin.get("max_supply"),
        "fully_diluted_valuation": quote.get(
            "fully_diluted_market_cap"
        ),
        "last_updated": quote.get("last_updated"),
    }


# -----------------------------------------
# Capability 1: Global market
# -----------------------------------------

class GlobalMetricsInput(BaseModel):
    pass


async def get_global_metrics():
    data = await global_metrics()
    quote = data.get("quote", {}).get("USD", {})

    return {
        "total_market_cap_usd": quote.get(
            "total_market_cap"
        ),
        "total_volume_24h_usd": quote.get(
            "total_volume_24h"
        ),
        "btc_dominance": data.get("btc_dominance"),
        "eth_dominance": data.get("eth_dominance"),
        "active_cryptocurrencies": data.get(
            "active_cryptocurrencies"
        ),
        "market_cap_change_24h": quote.get(
            "total_market_cap_yesterday_percentage_change"
        ),
        "last_updated": data.get("last_updated"),
        "sources": [
            source(
                "CoinMarketCap Global Charts",
                "https://coinmarketcap.com/charts/",
            )
        ],
    }


registry.register(
    name="get_global_metrics",
    description=(
        "Retrieve current global cryptocurrency market "
        "capitalization, trading volume, Bitcoin dominance, "
        "Ethereum dominance and overall market performance."
    ),
    input_model=GlobalMetricsInput,
    handler=get_global_metrics,
)


# -----------------------------------------
# Capability 2: Coin lookup and comparison
# -----------------------------------------

class CoinQuoteInput(BaseModel):
    symbols: list[str] = Field(
        min_length=1,
        max_length=10,
        description="Cryptocurrency ticker symbols, e.g. BTC, ETH, TAO",
    )


async def get_coin_quote(symbols):
    symbols = [
        symbol.upper().strip()
        for symbol in symbols
        if symbol.strip()
    ]

    data = await coin_quotes(symbols)

    coins = []
    sources = []

    for value in data.values():
        entries = value if isinstance(value, list) else [value]

        for coin in entries:
            coins.append(normalize_coin(coin))

            if coin.get("slug"):
                sources.append(
                    source(
                        f"CoinMarketCap: {coin['name']}",
                        "https://coinmarketcap.com/currencies/"
                        + coin["slug"] + "/",
                    )
                )

    return {
        "coins": coins,
        "sources": sources,
    }


registry.register(
    name="get_coin_quote",
    description=(
        "Retrieve current market data for one or more "
        "cryptocurrencies. Supports price, market cap, "
        "trading volume, supply, valuation and percentage "
        "changes. Can also compare multiple cryptocurrencies."
    ),
    input_model=CoinQuoteInput,
    handler=get_coin_quote,
)


# -----------------------------------------
# Capability 3: Project metadata
# -----------------------------------------

class CoinMetadataInput(BaseModel):
    symbol: str = Field(
        min_length=1,
        max_length=20,
        description="Cryptocurrency ticker symbol",
    )


async def get_coin_metadata(symbol):
    data = await coin_metadata(
        symbol.upper().strip()
    )

    projects = []
    sources = []

    for value in data.values():
        entries = value if isinstance(value, list) else [value]

        for coin in entries:
            urls = coin.get("urls") or {}

            projects.append({
                "id": coin.get("id"),
                "name": coin.get("name"),
                "symbol": coin.get("symbol"),
                "description": coin.get("description"),
                "category": coin.get("category"),
                "date_added": coin.get("date_added"),
                "date_launched": coin.get("date_launched"),
                "tags": coin.get("tags", []),
                "website": urls.get("website", []),
                "whitepaper": urls.get("technical_doc", []),
                "source_code": urls.get("source_code", []),
                "explorer": urls.get("explorer", []),
            })

            if coin.get("slug"):
                sources.append(
                    source(
                        f"CoinMarketCap: {coin['name']}",
                        "https://coinmarketcap.com/currencies/"
                        + coin["slug"] + "/",
                    )
                )

    return {
        "projects": projects,
        "sources": sources,
        "note": (
            "Project descriptions and links are metadata. "
            "They are not independently verified research. "
            "Linked documents have not been read."
        ),
    }


registry.register(
    name="get_coin_metadata",
    description=(
        "Look up a cryptocurrency project, its description, "
        "category, launch date, official website, whitepaper "
        "links, source code and blockchain explorers."
    ),
    input_model=CoinMetadataInput,
    handler=get_coin_metadata,
)


# -----------------------------------------
# Capability 4: Market screening
# -----------------------------------------

class MarketScreenInput(BaseModel):
    limit: int = Field(default=10, ge=1, le=100)

    category: str | None = Field(
        default=None,
        description=(
            "Category tag, e.g. ai-big-data, defi, gaming, "
            "depin, layer-1, or real-world-assets"
        ),
    )

    min_market_cap: float | None = Field(
        default=None,
        ge=0,
    )

    max_market_cap: float | None = Field(
        default=None,
        ge=0,
    )

    sort_by: Literal[
        "market_cap",
        "volume_24h",
        "percent_change_1h",
        "percent_change_24h",
        "percent_change_7d",
        "percent_change_30d",
        "price",
    ] = "market_cap"

    direction: Literal[
        "asc", "desc"
    ] = "desc"


async def screen_market(
    limit=10,
    category=None,
    min_market_cap=None,
    max_market_cap=None,
    sort_by="market_cap",
    direction="desc",
):
    listings = await market_listings(200)

    def normalize_tag(tag):
        return tag.lower().strip().replace(" ", "-")

    filtered = []

    for coin in listings:
        quote = coin.get("quote", {}).get("USD", {})

        market_cap = quote.get("market_cap")

        tags = [
            normalize_tag(
                tag if isinstance(tag, str)
                else tag.get("slug", tag.get("name", ""))
            )
            for tag in (coin.get("tags") or [])
        ]

        if category and normalize_tag(category) not in tags:
            continue

        if min_market_cap is not None:
            if market_cap is None or market_cap < min_market_cap:
                continue

        if max_market_cap is not None:
            if market_cap is None or market_cap > max_market_cap:
                continue

        if quote.get(sort_by) is None:
            continue

        filtered.append(coin)

    filtered.sort(
        key=lambda coin: coin["quote"]["USD"][sort_by],
        reverse=direction == "desc",
    )

    results = []

    for coin in filtered[:limit]:
        quote = coin["quote"]["USD"]

        results.append({
            "name": coin.get("name"),
            "symbol": coin.get("symbol"),
            "rank": coin.get("cmc_rank"),
            "price_usd": quote.get("price"),
            "market_cap_usd": quote.get("market_cap"),
            "volume_24h_usd": quote.get("volume_24h"),
            "change_24h": quote.get("percent_change_24h"),
            "sort_metric": sort_by,
            "sort_value": quote.get(sort_by),
            "last_updated": quote.get("last_updated"),
        })

    return {
        "results": results,
        "matched": len(filtered),
        "returned": len(results),
        "assets_screened": len(listings),
        "category": category,
        "sort_by": sort_by,
        "direction": direction,
        "note": (
            "Results are limited to the top 200 loaded "
            "cryptocurrencies by market cap. This is not "
            "a comprehensive search of the entire market."
        ),
        "sources": [
            source(
                "CoinMarketCap Cryptocurrency Rankings",
                "https://coinmarketcap.com/",
            )
        ],
    }


registry.register(
    name="screen_market",
    description=(
        "Screen the top 200 cryptocurrencies using category "
        "tags, market capitalization ranges, price, volume "
        "and performance. Find gainers, losers and projects "
        "within industries such as AI, DeFi and gaming. "
        "Results are limited to the loaded 200 assets."
    ),
    input_model=MarketScreenInput,
    handler=screen_market,
)
