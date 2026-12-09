
from datetime import datetime, timezone
from typing import Literal

from pydantic import BaseModel, Field

from backend.capabilities.registry import registry
from backend.providers.web_search import search, extract


def make_source(item):
    return {
        "title": item.get("title") or item["url"],
        "url": item["url"],
        "retrieved_at": datetime.now(
            timezone.utc
        ).isoformat(),
    }


# -----------------------------------------
# Internet search
# -----------------------------------------

class WebSearchInput(BaseModel):
    query: str = Field(
        min_length=2,
        max_length=400,
    )


async def search_web(query):
    results = await search(query)

    return {
        "results": results,
        "sources": [
            make_source(item)
            for item in results
        ],
    }


registry.register(
    name="search_web",
    description=(
        "Search the internet for cryptocurrency projects, "
        "technical information, controversies, independent "
        "research and current developments."
    ),
    input_model=WebSearchInput,
    handler=search_web,
)


# -----------------------------------------
# Recent news
# -----------------------------------------

class NewsSearchInput(BaseModel):
    query: str = Field(
        min_length=2,
        max_length=400,
    )

    time_range: Literal[
        "day", "week", "month", "year"
    ] = "week"


async def search_news(query, time_range="week"):
    results = await search(
        query=query,
        topic="news",
        time_range=time_range,
    )

    return {
        "articles": results,
        "time_range": time_range,
        "sources": [
            make_source(item)
            for item in results
        ],
    }


registry.register(
    name="search_news",
    description=(
        "Find recent cryptocurrency news, announcements, "
        "security incidents, regulatory developments "
        "and market events."
    ),
    input_model=NewsSearchInput,
    handler=search_news,
)


# -----------------------------------------
# Read a website or article
# -----------------------------------------

class ReadWebsiteInput(BaseModel):
    url: str = Field(max_length=2000)

    question: str = Field(
        default="",
        max_length=300,
    )


async def read_webpage(url, question=""):
    result = await extract(url, question)

    return {
        "content": result["content"],
        "truncated": result["truncated"],
        "query_focused": result["query_focused"],
        "sources": [
            make_source(result)
        ],
    }


registry.register(
    name="read_webpage",
    description=(
        "Retrieve content from a public website, article "
        "or technical documentation URL. May return "
        "only relevant excerpts rather than the full page."
    ),
    input_model=ReadWebsiteInput,
    handler=read_webpage,
)
