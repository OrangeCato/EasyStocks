
from datetime import datetime, timezone

from pydantic import BaseModel, Field

from backend.capabilities.registry import registry
from backend.providers.web_search import search


class SentimentInput(BaseModel):
    project: str = Field(
        min_length=2,
        max_length=100,
    )


async def research_sentiment(project):
    results = await search(
        f"{project} cryptocurrency recent opinions "
        "community concerns positive developments criticism",
        time_range="month",
    )

    return {
        "project": project,
        "evidence": results,
        "note": (
            "This is a small sample of public web sources, "
            "not a representative measurement of investor "
            "or community sentiment. Do not invent percentages."
        ),
        "sources": [
            {
                "title": item["title"],
                "url": item["url"],
                "retrieved_at": datetime.now(
                    timezone.utc
                ).isoformat(),
            }
            for item in results
        ],
    }


registry.register(
    name="research_sentiment",
    description=(
        "Gather recent public opinions, positive "
        "developments, criticisms and concerns about "
        "a cryptocurrency project for qualitative "
        "sentiment analysis."
    ),
    input_model=SentimentInput,
    handler=research_sentiment,
)
