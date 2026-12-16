import platform
from datetime import datetime, timezone
from fastapi import APIRouter, Depends

from app.config import Settings, get_settings
from app.memory.hindsight_manager import HindsightMemoryManager
from app.schemas.health import HealthResponse, HindsightStatus, LlmProviderStatus
from app.services.openrouter_client import OpenRouterService

router = APIRouter(tags=["health"])


@router.get("/health", response_model=HealthResponse)
async def health_check(settings: Settings = Depends(get_settings)) -> HealthResponse:
    memory_manager = HindsightMemoryManager(settings)
    hindsight_status = await memory_manager.check_connection()

    openrouter_service = OpenRouterService(settings)
    llm_status = await openrouter_service.verify_auth()

    return HealthResponse(
        status="UP",
        service="dealmind-ai-service",
        python_version=platform.python_version(),
        timestamp=datetime.now(timezone.utc),
        hindsight=hindsight_status,
        llm=llm_status,
    )


@router.get("/health/hindsight", response_model=HindsightStatus)
async def hindsight_health_check(settings: Settings = Depends(get_settings)) -> HindsightStatus:
    manager = HindsightMemoryManager(settings)
    return await manager.check_connection()


@router.get("/health/llm", response_model=LlmProviderStatus)
async def llm_health_check(settings: Settings = Depends(get_settings)) -> LlmProviderStatus:
    service = OpenRouterService(settings)
    return await service.verify_auth()
