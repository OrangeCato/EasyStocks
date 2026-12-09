
import inspect

from dataclasses import dataclass
from typing import Callable, Any

from pydantic import BaseModel


@dataclass
class Capability:
    name: str
    description: str
    input_model: type[BaseModel]
    handler: Callable


class CapabilityRegistry:
    def __init__(self):
        self._capabilities: dict[str, Capability] = {}

    def register(
        self,
        name: str,
        description: str,
        input_model: type[BaseModel],
        handler: Callable,
    ):
        if name in self._capabilities:
            raise ValueError(
                f"Capability already exists: {name}"
            )

        self._capabilities[name] = Capability(
            name=name,
            description=description,
            input_model=input_model,
            handler=handler,
        )

    def definitions(self) -> list[dict]:
        return [
            {
                "type": "function",
                "function": {
                    "name": capability.name,
                    "description": capability.description,
                    "parameters": (
                        capability.input_model
                        .model_json_schema()
                    ),
                },
            }
            for capability in self._capabilities.values()
        ]

    async def execute(
        self,
        name: str,
        arguments: dict,
    ) -> Any:

        capability = self._capabilities.get(name)

        if capability is None:
            raise ValueError(
                f"Unknown capability: {name}"
            )

        validated = (
            capability.input_model
            .model_validate(arguments)
        )

        result = capability.handler(
            **validated.model_dump()
        )

        if inspect.isawaitable(result):
            result = await result

        return result

    def names(self) -> list[str]:
        return list(self._capabilities.keys())


registry = CapabilityRegistry()
