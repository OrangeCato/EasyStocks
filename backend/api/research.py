
import logging
import httpx

from fastapi import APIRouter, HTTPException

from backend.agent.schemas import (
    ResearchRequest,
    ResearchResponse,
)
from backend.agent.orchestrator import orchestrator
from backend.capabilities.registry import registry


logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/api/research",
    tags=["Research"],
)


@router.post(
    "/chat",
    response_model=ResearchResponse,
)
async def research_chat(request: ResearchRequest):
    try:
        return await orchestrator.run(request)

    except httpx.HTTPStatusError as error:
        status = error.response.status_code

        if status == 429:
            raise HTTPException(
                status_code=429,
                detail={
                    "code": "AI_CAPACITY",
                    "message": "The assistant is temporarily busy.",
                },
            )

        logger.exception("AI provider request failed")

        raise HTTPException(
            status_code=503,
            detail={
                "code": "AI_UNAVAILABLE",
                "message": "The assistant is temporarily unavailable.",
            },
        )

    except httpx.RequestError:
        logger.exception("AI provider connection failed")

        raise HTTPException(
            status_code=503,
            detail={
                "code": "AI_UNAVAILABLE",
                "message": "The assistant is temporarily unavailable.",
            },
        )

    except RuntimeError as error:
        if str(error) == (
            "All research models are temporarily unavailable"
        ):
            raise HTTPException(
                status_code=429,
                detail={
                    "code": "AI_CAPACITY",
                    "message": "The assistant is temporarily busy.",
                },
            )

        logger.exception("Research runtime error")

        raise HTTPException(
            status_code=500,
            detail="Research could not be completed.",
        )

    except Exception:
        logger.exception("Research request failed")

        raise HTTPException(
            status_code=500,
            detail="Research could not be completed.",
        )


@router.get("/capabilities")
async def available_capabilities():
    return {
        "capabilities": registry.definitions(),
        "count": len(registry.names()),
    }
