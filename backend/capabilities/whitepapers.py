
from datetime import datetime, timezone

from pydantic import BaseModel, Field

from backend.capabilities.registry import registry
from backend.providers.web_search import search, extract


class WhitepaperSearchInput(BaseModel):
    project: str = Field(
        min_length=2,
        max_length=100,
    )


async def find_whitepaper(project):
    results = await search(
        f"{project} official blockchain whitepaper "
        "technical documentation"
    )

    return {
        "documents": results,
        "note": (
            "These are candidate documents. "
            "Verify official provenance before analysis."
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
    name="find_whitepaper",
    description=(
        "Find candidate official whitepapers and technical "
        "documentation for a cryptocurrency project."
    ),
    input_model=WhitepaperSearchInput,
    handler=find_whitepaper,
)


class WhitepaperReadInput(BaseModel):
    url: str = Field(max_length=2000)

    focus: str = Field(
        default=(
            "Purpose, architecture, consensus, "
            "tokenomics, limitations and risks"
        ),
        max_length=300,
    )


async def read_whitepaper(url, focus):
    result = await extract(
        url=url,
        question=focus,
    )

    return {
        "document_content": result["content"],
        "analysis_scope": "Extracted relevant excerpts",
        "truncated": result["truncated"],
        "note": (
            "Do not claim to have analyzed the entire "
            "whitepaper. Explain only the retrieved content."
        ),
        "sources": [
            {
                "title": "Technical document",
                "url": result["url"],
                "retrieved_at": datetime.now(
                    timezone.utc
                ).isoformat(),
            }
        ],
    }


registry.register(
    name="read_whitepaper",
    description=(
        "Retrieve relevant content from a whitepaper or "
        "technical document for beginner-friendly analysis. "
        "Extraction may fail for some PDFs or protected pages."
    ),
    input_model=WhitepaperReadInput,
    handler=read_whitepaper,
)
