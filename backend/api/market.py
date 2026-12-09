
import time
import logging

from fastapi import APIRouter, HTTPException, Query

from backend.providers.coinmarketcap import cmc_get

logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/api/market",
    tags=["Market"],
)

METADATA_CACHE = {}
METADATA_TTL = 86400
MAX_CACHE_SIZE = 2000


@router.get("/metadata")
async def get_metadata(
    ids: str = Query(max_length=1000),
):
    requested_ids = list(dict.fromkeys(
        value.strip()
        for value in ids.split(",")
        if value.strip()
    ))

    if not requested_ids:
        return {"data": {}}

    if (
        len(requested_ids) > 50
        or not all(value.isdigit() for value in requested_ids)
    ):
        raise HTTPException(
            status_code=400,
            detail="Provide up to 50 valid cryptocurrency IDs",
        )

    now = time.monotonic()

    results = {}
    missing = []

    for coin_id in requested_ids:
        cached = METADATA_CACHE.get(coin_id)

        if cached and now - cached[0] < METADATA_TTL:
            results[coin_id] = cached[1]
        else:
            missing.append(coin_id)

    if missing:
        try:
            data = await cmc_get(
                "/v2/cryptocurrency/info",
                {"id": ",".join(missing)},
            )

            for coin_id in missing:
                coin = data.get(coin_id)

                if not isinstance(coin, dict):
                    continue

                urls = coin.get("urls") or {}

                entry = {
                    "logo": coin.get("logo") or "",
                    "description": (
                        coin.get("description") or ""
                    )[:350],
                    "website": urls.get("website", []),
                    "whitepaper": urls.get("technical_doc", []),
                }

                if len(METADATA_CACHE) >= MAX_CACHE_SIZE:
                    METADATA_CACHE.pop(
                        next(iter(METADATA_CACHE))
                    )

                METADATA_CACHE[coin_id] = (
                    time.monotonic(),
                    entry,
                )

                results[coin_id] = entry

        except Exception:
            logger.exception(
                "CoinMarketCap metadata lookup failed"
            )

            raise HTTPException(
                status_code=502,
                detail="Project metadata unavailable",
            )

    return {"data": results}
