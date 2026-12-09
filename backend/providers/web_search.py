
import os
import time
import json
import httpx

from urllib.parse import urlsplit
from backend.config import settings


BASE_URL = "https://api.tavily.com"

CACHE = {}
CACHE_TTL = 1800
MAX_CACHE_SIZE = 200


async def tavily_request(endpoint, payload):
    api_key = os.getenv("TAVILY_API_KEY", "").strip()

    if not api_key:
        raise RuntimeError("Tavily API key not configured")

    cache_key = (
        endpoint,
        json.dumps(payload, sort_keys=True),
    )

    cached = CACHE.get(cache_key)

    if cached:
        timestamp, data = cached

        if time.monotonic() - timestamp < CACHE_TTL:
            return data

    async with httpx.AsyncClient(timeout=45) as client:
        response = await client.post(
            f"{BASE_URL}/{endpoint}",
            headers={
                "Authorization": f"Bearer {api_key}",
                "Content-Type": "application/json",
            },
            json=payload,
        )

        response.raise_for_status()
        data = response.json()

    if len(CACHE) >= MAX_CACHE_SIZE:
        CACHE.pop(next(iter(CACHE)))

    CACHE[cache_key] = (
        time.monotonic(),
        data,
    )

    return data


async def search(query, topic="general", time_range=None):
    payload = {
        "query": query,
        "topic": topic,
        "search_depth": "basic",
        "max_results": 4,
        "include_answer": False,
        "include_raw_content": False,
        "include_published_date": True,
        "auto_parameters": False,
    }

    if time_range:
        payload["time_range"] = time_range

    data = await tavily_request("search", payload)

    results = []

    for item in data.get("results", []):
        url = item.get("url", "")

        if not url.startswith(("https://", "http://")):
            continue

        results.append({
            "title": item.get("title") or url,
            "url": url,
            "content": (item.get("content") or "")[:900],
            "published_date": item.get("published_date"),
        })

    return results


async def extract(url, question=""):
    parsed = urlsplit(url)

    if (
        parsed.scheme not in ("http", "https")
        or not parsed.hostname
        or parsed.username
        or parsed.password
    ):
        raise ValueError("A valid public website URL is required")

    payload = {
        "urls": [url],
        "extract_depth": "basic",
        "format": "markdown",
        "include_images": False,
    }

    if question:
        payload["query"] = question
        payload["chunks_per_source"] = 3

    data = await tavily_request("extract", payload)

    for result in data.get("results", []):
        content = result.get("raw_content") or ""

        if content.strip():
            return {
                "url": result.get("url") or url,
                "content": content[:4500],
                "truncated": len(content) > 4500,
                "query_focused": bool(question),
            }

    raise RuntimeError("Unable to extract document content")
