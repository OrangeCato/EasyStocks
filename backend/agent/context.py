
import json
from datetime import datetime, timezone

from backend.config import settings
from backend.agent.prompts import SYSTEM_PROMPT
from backend.agent.schemas import ResearchRequest


def build_context(
    request: ResearchRequest
) -> list[dict]:

    current_date = datetime.now(
        timezone.utc
    ).isoformat()

    system = (
        SYSTEM_PROMPT
        + f"\nCurrent UTC date: {current_date}\n"
    )

    messages = [
        {
            "role": "system",
            "content": system,
        }
    ]

    if request.strategy:
        messages.append({
            "role": "user",
            "content": (
                "My investment strategy context is: "
                + json.dumps(request.strategy)
            ),
        })

    history = request.history[
        -settings.MAX_HISTORY_MESSAGES:
    ]

    for message in history:
        messages.append({
            "role": message.role,
            "content": message.content,
        })

    messages.append({
        "role": "user",
        "content": request.message,
    })

    return messages
