from datetime import datetime
from typing import Any
from pydantic import BaseModel


class HindsightStatus(BaseModel):
    status: str
    configured: bool
    base_url: str
    api_version: str | None = None
    detail: str | None = None


class LlmProviderStatus(BaseModel):
    provider: str
    status: str
    configured: bool
    base_url: str
    model: str | None = None
    detail: str | None = None


class HealthResponse(BaseModel):
    status: str
    service: str
    python_version: str
    timestamp: datetime
    hindsight: HindsightStatus
    llm: LlmProviderStatus
    metadata: dict[str, Any] = {}
