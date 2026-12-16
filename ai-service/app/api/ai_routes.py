from fastapi import APIRouter, Depends, HTTPException, Query

from app.agents.deal_intelligence import DealIntelligenceAgent
from app.config import Settings, get_settings
from app.memory.hindsight_manager import HindsightMemoryManager, HindsightServiceError
from app.schemas.ai import (
    AnalyzeInteractionRequest,
    AssistantQueryRequest,
    AssistantQueryResponse,
    InteractionAnalysisResult,
    ListMemoriesResponse,
    MeetingPrepRequest,
    MeetingPrepResponse,
    RecallMemoryRequest,
    RecallMemoryResponse,
    RecommendDealRequest,
    RecommendDealResponse,
    ReflectMemoryRequest,
    ReflectMemoryResponse,
    RetainMemoryRequest,
    RetainMemoryResponse,
    RetainOutcomeRequest,
    RiskAnalysisRequest,
    RiskAnalysisResponse,
)
from app.services.openrouter_client import OpenRouterError, OpenRouterService

router = APIRouter(prefix="/api/ai", tags=["ai-intelligence"])


def _handle_service_error(exc: Exception) -> HTTPException:
    if isinstance(exc, (OpenRouterError, HindsightServiceError)):
        return HTTPException(status_code=exc.status_code, detail=exc.message)
    return HTTPException(status_code=500, detail=str(exc))


@router.post("/analyze", response_model=InteractionAnalysisResult)
async def analyze_interaction(
    request: AnalyzeInteractionRequest,
    settings: Settings = Depends(get_settings),
) -> InteractionAnalysisResult:
    agent = DealIntelligenceAgent(OpenRouterService(settings), HindsightMemoryManager(settings))
    try:
        return await agent.analyze_interaction(request)
    except Exception as exc:
        raise _handle_service_error(exc) from exc


@router.post("/retain", response_model=RetainMemoryResponse)
async def retain_memory(
    request: RetainMemoryRequest,
    settings: Settings = Depends(get_settings),
) -> RetainMemoryResponse:
    manager = HindsightMemoryManager(settings)
    try:
        return await manager.retain_interaction(
            bank_id=request.bank_id,
            company_id=request.company_id,
            customer_id=request.customer_id,
            customer_name=request.customer_name,
            deal_id=request.deal_id,
            deal_name=request.deal_name,
            interaction_id=request.interaction_id,
            content=request.content,
            memory_category=request.memory_category,
            source=request.source,
            timestamp=request.timestamp,
            metadata=request.metadata,
            extra_tags=request.tags,
        )
    except Exception as exc:
        raise _handle_service_error(exc) from exc


@router.post("/retain-outcome", response_model=RetainMemoryResponse)
async def retain_outcome(
    request: RetainOutcomeRequest,
    settings: Settings = Depends(get_settings),
) -> RetainMemoryResponse:
    manager = HindsightMemoryManager(settings)
    try:
        return await manager.retain_deal_outcome(
            bank_id=request.bank_id,
            company_id=request.company_id,
            customer_id=request.customer_id,
            customer_name=request.customer_name,
            deal_id=request.deal_id,
            deal_name=request.deal_name,
            outcome_id=request.outcome_id,
            outcome=request.outcome,
            strategy_used=request.strategy_used,
            feedback=request.feedback,
        )
    except Exception as exc:
        raise _handle_service_error(exc) from exc


@router.post("/recall", response_model=RecallMemoryResponse)
async def recall_memories(
    request: RecallMemoryRequest,
    settings: Settings = Depends(get_settings),
) -> RecallMemoryResponse:
    manager = HindsightMemoryManager(settings)
    try:
        return await manager.recall_memories(
            bank_id=request.bank_id,
            company_id=request.company_id,
            query=request.query,
            customer_id=request.customer_id,
            deal_id=request.deal_id,
            extra_tags=request.tags,
            max_tokens=request.max_tokens,
        )
    except Exception as exc:
        raise _handle_service_error(exc) from exc


@router.post("/reflect", response_model=ReflectMemoryResponse)
async def reflect_memories(
    request: ReflectMemoryRequest,
    settings: Settings = Depends(get_settings),
) -> ReflectMemoryResponse:
    manager = HindsightMemoryManager(settings)
    try:
        return await manager.reflect_on_memories(
            bank_id=request.bank_id,
            company_id=request.company_id,
            query=request.query,
            context=request.context,
            customer_id=request.customer_id,
            deal_id=request.deal_id,
            budget=request.budget,
        )
    except Exception as exc:
        raise _handle_service_error(exc) from exc


@router.get("/memories", response_model=ListMemoriesResponse)
async def list_memories(
    bank_id: str = Query(...),
    company_id: str = Query(...),
    customer_id: str | None = Query(default=None),
    deal_id: str | None = Query(default=None),
    limit: int = Query(default=50, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    settings: Settings = Depends(get_settings),
) -> ListMemoriesResponse:
    manager = HindsightMemoryManager(settings)
    try:
        return await manager.list_memories(
            bank_id=bank_id,
            company_id=company_id,
            customer_id=customer_id,
            deal_id=deal_id,
            limit=limit,
            offset=offset,
        )
    except Exception as exc:
        raise _handle_service_error(exc) from exc


@router.post("/recommend", response_model=RecommendDealResponse)
async def recommend_deal_strategy(
    request: RecommendDealRequest,
    settings: Settings = Depends(get_settings),
) -> RecommendDealResponse:
    agent = DealIntelligenceAgent(OpenRouterService(settings), HindsightMemoryManager(settings))
    try:
        return await agent.generate_recommendation(request)
    except Exception as exc:
        raise _handle_service_error(exc) from exc


@router.post("/meeting-prep", response_model=MeetingPrepResponse)
async def meeting_preparation(
    request: MeetingPrepRequest,
    settings: Settings = Depends(get_settings),
) -> MeetingPrepResponse:
    agent = DealIntelligenceAgent(OpenRouterService(settings), HindsightMemoryManager(settings))
    try:
        return await agent.generate_meeting_prep(request)
    except Exception as exc:
        raise _handle_service_error(exc) from exc


@router.post("/risk-analysis", response_model=RiskAnalysisResponse)
async def deal_risk_analysis(
    request: RiskAnalysisRequest,
    settings: Settings = Depends(get_settings),
) -> RiskAnalysisResponse:
    agent = DealIntelligenceAgent(OpenRouterService(settings), HindsightMemoryManager(settings))
    try:
        return await agent.analyze_deal_risk(request)
    except Exception as exc:
        raise _handle_service_error(exc) from exc


@router.post("/assistant", response_model=AssistantQueryResponse)
async def assistant_query(
    request: AssistantQueryRequest,
    settings: Settings = Depends(get_settings),
) -> AssistantQueryResponse:
    agent = DealIntelligenceAgent(OpenRouterService(settings), HindsightMemoryManager(settings))
    try:
        return await agent.answer_question(request)
    except Exception as exc:
        raise _handle_service_error(exc) from exc
