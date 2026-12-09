
import os
import json
import logging
import httpx

from backend.config import settings
from backend.capabilities.registry import registry

logger = logging.getLogger(__name__)

ROUTER_MODEL = os.getenv(
    "ROUTER_MODEL",
    "openai/gpt-oss-20b",
)

ROUTER_PROMPT = """
You are the capability router for EasyStocks,
a cryptocurrency research assistant.

Select the tools needed to answer the user's
question accurately.

Rules:
- Do not answer the question.
- Select only relevant capabilities.
- Consider the recent conversation context.
- General educational questions may need no tools.
- Current market information requires market tools.
- Recent events require news or web research.
- Whitepaper analysis requires document retrieval.
- Controversies require independent research.
- Select multiple tools when necessary.
- Use only names from the provided catalogue.

Return JSON only:
{"tools": ["tool_name"]}

If no tools are necessary:
{"tools": []}
"""


async def select_capabilities(question, history=None):
    definitions = registry.definitions()

    available = {
        item["function"]["name"]: item
        for item in definitions
    }

    catalogue = [
        {
            "name": item["function"]["name"],
            "description": item["function"]["description"],
        }
        for item in definitions
    ]

    context = [
        {
            "role": message.role,
            "content": message.content[:600],
        }
        for message in (history or [])[-2:]
    ]

    payload = {
        "model": ROUTER_MODEL,
        "messages": [
            {
                "role": "system",
                "content": ROUTER_PROMPT,
            },
            {
                "role": "user",
                "content": json.dumps({
                    "capabilities": catalogue,
                    "recent_context": context,
                    "question": question,
                }),
            },
        ],
        "reasoning_effort": "low",
        "max_completion_tokens": 512,
        "response_format": {
            "type": "json_object",
        },
    }

    try:
        async with httpx.AsyncClient(
            timeout=20
        ) as client:

            response = await client.post(
                f"{settings.LLM_BASE_URL}/chat/completions",
                headers={
                    "Authorization":
                        f"Bearer {settings.LLM_API_KEY}",
                    "Content-Type": "application/json",
                },
                json=payload,
            )

            response.raise_for_status()

        data = response.json()

        content = data["choices"][0]["message"]["content"]

        result = json.loads(content)

        selected = result.get("tools")

        if not isinstance(selected, list):
            raise ValueError("Invalid routing response")

        if not all(
            isinstance(name, str) and name in available
            for name in selected
        ):
            raise ValueError("Unknown capability selected")

        selected = list(dict.fromkeys(selected))

        logger.info(
            "Router selected: %s",
            selected,
        )

        return [
            available[name]
            for name in selected
        ]

    except Exception as error:
        logger.warning(
            "Capability router unavailable: %s",
            type(error).__name__,
        )

        # Fall back to the full capability catalogue.
        # The main agent remains functional even if
        # the routing model is temporarily unavailable.
        return definitions
