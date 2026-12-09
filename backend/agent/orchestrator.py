
import json
import logging

from backend.config import settings
from backend.providers.llm import llm
from backend.capabilities.registry import registry
from backend.agent.context import build_context
from backend.agent.schemas import (
    ResearchRequest,
    ResearchResponse,
    ResearchSource,
    ToolExecution,
)
from backend.agent.router import select_capabilities

logger = logging.getLogger(__name__)


class ResearchOrchestrator:

    async def run(
        self,
        request: ResearchRequest,
    ) -> ResearchResponse:

        messages = build_context(request)

        tools_used = []
        sources = {}
        tool_count = 0

        definitions = await select_capabilities(
        request.message,
        request.history,
    )

        for step in range(settings.MAX_AGENT_STEPS):

            message = await llm.complete(
                messages=messages,
                tools=definitions,
            )

            calls = message.get("tool_calls") or []

            # No additional tools requested.
            if not calls:
                return ResearchResponse(
                    answer=(
                        message.get("content")
                        or message.get("refusal")
                        or "No response was generated."
                    ),
                    sources=list(sources.values()),
                    tools_used=tools_used,
                )

            messages.append({
                "role": "assistant",
                "content": message.get("content"),
                "tool_calls": calls,
            })

            for call in calls:

                name = call["function"]["name"]
                raw_arguments = call["function"]["arguments"]

                arguments = {}

                if tool_count >= settings.MAX_TOOL_CALLS:
                    result = {
                        "error": "Tool execution limit reached"
                    }

                else:
                    tool_count += 1

                    try:
                        arguments = json.loads(raw_arguments)

                        if not isinstance(arguments, dict):
                            raise ValueError(
                                "Invalid tool arguments"
                            )

                        result = await registry.execute(
                            name=name,
                            arguments=arguments,
                        )

                        if isinstance(result, dict):

                            normalized_sources = []

                            for item in result.get("sources", []):

                                if not item.get("url"):
                                    continue

                                url = item["url"]

                                if url not in sources:
                                    sources[url] = ResearchSource(
                                        id=f"S{len(sources) + 1}",
                                        title=item.get(
                                            "title", url
                                        ),
                                        url=url,
                                        retrieved_at=item.get(
                                            "retrieved_at"
                                        ),
                                    )

                                normalized_sources.append(
                                    sources[url].model_dump()
                                )

                            if "sources" in result:
                                result["sources"] = normalized_sources

                        tools_used.append(
                            ToolExecution(
                                name=name,
                                arguments=arguments,
                                success=True,
                            )
                        )

                    except Exception:
                        logger.exception(
                            "Capability failed: %s", name
                        )

                        result = {
                            "error": (
                                f"Capability {name} failed "
                                "or received invalid arguments"
                            )
                        }

                        tools_used.append(
                            ToolExecution(
                                name=name,
                                arguments=arguments,
                                success=False,
                            )
                        )

                messages.append({
                    "role": "tool",
                    "tool_call_id": call["id"],
                    "content": json.dumps(
                        result,
                        default=str,
                        ensure_ascii=False,
                    ),
                })

            if tool_count >= settings.MAX_TOOL_CALLS:
                break

        # Give the model one final synthesis opportunity,
        # without allowing additional tool calls.

        messages.append({
            "role": "system",
            "content": (
                "The research execution limit has been "
                "reached. Answer using the available "
                "evidence. Clearly identify incomplete "
                "research and missing information."
            ),
        })

        final_message = await llm.complete(
            messages=messages
        )

        return ResearchResponse(
            answer=(
                final_message.get("content")
                or "Research could not be completed."
            ),
            sources=list(sources.values()),
            tools_used=tools_used,
            completed=False,
        )


orchestrator = ResearchOrchestrator()
