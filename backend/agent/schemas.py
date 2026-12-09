
from typing import Literal

from pydantic import BaseModel, Field


class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]

    content: str = Field(
        max_length=30000
    )


class ResearchRequest(BaseModel):
    message: str = Field(
        min_length=1,
        max_length=30000,
    )

    history: list[ChatMessage] = Field(
        default_factory=list,
        max_length=100,
    )

    strategy: str | None = Field(
        default=None,
        max_length=4000,
    )


class ResearchSource(BaseModel):
    id: str
    title: str
    url: str
    retrieved_at: str | None = None


class ToolExecution(BaseModel):
    name: str
    arguments: dict
    success: bool


class ResearchResponse(BaseModel):
    answer: str

    sources: list[ResearchSource] = Field(
        default_factory=list
    )

    tools_used: list[ToolExecution] = Field(
        default_factory=list
    )

    completed: bool = True
