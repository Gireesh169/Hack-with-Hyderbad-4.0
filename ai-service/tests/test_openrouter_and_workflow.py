import asyncio
import uuid
from unittest.mock import AsyncMock, MagicMock, patch

import httpx
import pytest
from fastapi.testclient import TestClient
from openai import RateLimitError

from app.config import Settings
from app.main import create_app
from app.memory.hindsight_manager import HindsightMemoryManager
from app.schemas.ai import AnalyzeInteractionRequest, InteractionAnalysisResult
from app.services.openrouter_client import OpenRouterError, OpenRouterService


def test_openrouter_invalid_api_key_handling():
    settings = Settings(
        ai_provider="openrouter",
        openrouter_base_url="https://openrouter.ai/api/v1",
        openrouter_api_key="sk-or-v1-invalid-test-key",
        openrouter_model="openai/gpt-4o-mini",
    )
    service = OpenRouterService(settings)

    mock_response = MagicMock(status_code=401, text="Unauthorized")
    with patch("app.services.openrouter_client.httpx.AsyncClient") as mock_http_cls:
        mock_http = AsyncMock()
        mock_http.get = AsyncMock(return_value=mock_response)
        mock_http_cls.return_value.__aenter__.return_value = mock_http

        auth_status = asyncio.run(service.verify_auth())
        assert auth_status.status == "AUTH_ERROR"

        with pytest.raises(OpenRouterError) as exc_info:
            asyncio.run(service.validate_model_capabilities())
        assert exc_info.value.status_code == 401


def test_openrouter_unavailable_model_error():
    settings = Settings(
        ai_provider="openrouter",
        openrouter_base_url="https://openrouter.ai/api/v1",
        openrouter_api_key="test-key",
        openrouter_model="nonexistent/unavailable-model",
    )
    service = OpenRouterService(settings)

    mock_response = MagicMock(
        status_code=200,
        json=lambda: {"data": [{"id": "openai/gpt-4o-mini", "supported_parameters": ["response_format"]}]},
    )
    with patch("app.services.openrouter_client.httpx.AsyncClient") as mock_http_cls:
        mock_http = AsyncMock()
        mock_http.get = AsyncMock(return_value=mock_response)
        mock_http_cls.return_value.__aenter__.return_value = mock_http

        with pytest.raises(OpenRouterError) as exc_info:
            asyncio.run(service.validate_model_capabilities())
        assert exc_info.value.status_code == 400
        assert "unavailable" in exc_info.value.message.lower()


def test_openrouter_rate_limit_error_handling():
    settings = Settings(
        ai_provider="openrouter",
        openrouter_base_url="https://openrouter.ai/api/v1",
        openrouter_api_key="test-key",
        openrouter_model="openai/gpt-4o-mini",
    )
    service = OpenRouterService(settings)

    req = httpx.Request("POST", "https://openrouter.ai/api/v1/chat/completions")
    resp = httpx.Response(status_code=429, request=req)
    rate_limit_exc = RateLimitError("Rate limit reached", response=resp, body=None)

    mock_client = MagicMock()
    mock_client.chat.completions.create = AsyncMock(side_effect=rate_limit_exc)
    mock_client.close = AsyncMock()

    with patch.object(service, "create_client", return_value=mock_client):
        with pytest.raises(OpenRouterError) as exc_info:
            asyncio.run(service.generate_text("Hello"))
    assert exc_info.value.status_code == 429
    assert "rate limit" in exc_info.value.message.lower()


def test_openrouter_capability_check_rejects_model_without_structured_outputs():
    settings = Settings(
        ai_provider="openrouter",
        openrouter_base_url="https://openrouter.ai/api/v1",
        openrouter_api_key="test-key",
        openrouter_model="legacy/text-only-model",
    )
    service = OpenRouterService(settings)

    mock_response = MagicMock(
        status_code=200,
        json=lambda: {"data": [{"id": "legacy/text-only-model", "supported_parameters": ["temperature"]}]},
    )
    with patch("app.services.openrouter_client.httpx.AsyncClient") as mock_http_cls:
        mock_http = AsyncMock()
        mock_http.get = AsyncMock(return_value=mock_response)
        mock_http_cls.return_value.__aenter__.return_value = mock_http

        with pytest.raises(OpenRouterError) as exc_info:
            asyncio.run(service.validate_model_capabilities(require_structured_output=True))
        assert exc_info.value.status_code == 400
        assert "structured outputs" in exc_info.value.message.lower()


@pytest.mark.skipif(
    not (Settings().openrouter_api_key and Settings().openrouter_model),
    reason="OPENROUTER_API_KEY and OPENROUTER_MODEL required for live OpenRouter tests",
)
def test_live_openrouter_auth_prompt_and_structured_analysis():
    settings = Settings()
    service = OpenRouterService(settings)

    # 1. Verify OpenRouter API authentication
    auth = asyncio.run(service.verify_auth())
    assert auth.status == "CONNECTED", f"Expected CONNECTED, got {auth}"

    # 2. Send a simple test prompt and validate response
    reply = asyncio.run(service.generate_text("Reply with the single word: READY"))
    assert "READY" in reply.upper()

    # 3. Test structured interaction analysis via FastAPI endpoint
    client = TestClient(create_app())
    payload = AnalyzeInteractionRequest(
        company_id="comp-test",
        customer_id="cust-abc",
        customer_name="ABC Technologies",
        deal_id="deal-abc-1",
        deal_name="ABC Enterprise Rollout",
        interaction_type="MEETING",
        notes=(
            "Customer likes the product capabilities, but said implementation pricing is too high. "
            "They are also evaluating Competitor X and asked for a technical onboarding demo next week."
        ),
        competitors_known="Competitor X",
        deal_stage="NEGOTIATION",
    ).model_dump()

    res = client.post("/api/ai/analyze", json=payload)
    assert res.status_code == 200, res.text
    parsed = InteractionAnalysisResult.model_validate(res.json())
    assert parsed.sentiment
    assert len(parsed.objections) >= 1
    assert any("competitor x" in c.lower() for c in parsed.competitors)
    assert len(parsed.buying_signals) >= 1


@pytest.mark.skipif(
    not (
        Settings().hindsight_api_key
        and Settings().openrouter_api_key
        and Settings().openrouter_model
    ),
    reason="HINDSIGHT_API_KEY and OPENROUTER_API_KEY required for live Hindsight + OpenRouter workflow test",
)
def test_live_hindsight_retain_recall_reflect_and_recommendation_workflow():
    settings = Settings()
    manager = HindsightMemoryManager(settings)
    client = TestClient(create_app())

    unique = str(uuid.uuid4())[:8]
    bank_id = f"dealmind-test-{unique}"
    company_id = f"comp-{unique}"
    customer_id = f"cust-{unique}"
    deal_id = f"deal-{unique}"

    try:
        # 1. Analyze interaction with OpenRouter
        analyze_res = client.post(
            "/api/ai/analyze",
            json={
                "company_id": company_id,
                "customer_id": customer_id,
                "customer_name": "ABC Technologies",
                "deal_id": deal_id,
                "deal_name": "ABC Onboarding Suite",
                "interaction_type": "MEETING",
                "notes": "Customer raised pricing objection and requested guided implementation onboarding instead of discount.",
                "deal_stage": "NEGOTIATION",
            },
        )
        assert analyze_res.status_code == 200, analyze_res.text

        # 2. RETAIN interaction in Hindsight
        retain_res = client.post(
            "/api/ai/retain",
            json={
                "bank_id": bank_id,
                "company_id": company_id,
                "customer_id": customer_id,
                "customer_name": "ABC Technologies",
                "deal_id": deal_id,
                "deal_name": "ABC Onboarding Suite",
                "interaction_id": f"int-{unique}",
                "content": (
                    "ABC Technologies stated pricing is too high, mentioned Competitor X, "
                    "and emphasized that guided implementation support matters more than a discount."
                ),
            },
        )
        assert retain_res.status_code == 200, retain_res.text
        assert retain_res.json()["success"] is True

        # 3. RECALL historical context from Hindsight
        recall_res = client.post(
            "/api/ai/recall",
            json={
                "bank_id": bank_id,
                "company_id": company_id,
                "customer_id": customer_id,
                "query": "What objections and onboarding preferences did ABC Technologies raise?",
            },
        )
        assert recall_res.status_code == 200, recall_res.text
        assert recall_res.json()["count"] >= 1

        # 4. REFLECT over memories in Hindsight
        reflect_res = client.post(
            "/api/ai/reflect",
            json={
                "bank_id": bank_id,
                "company_id": company_id,
                "customer_id": customer_id,
                "query": "What strategy fits ABC Technologies based on their concerns?",
            },
        )
        assert reflect_res.status_code == 200, reflect_res.text
        assert len(reflect_res.json()["reflection"]) > 0

        # 5. Personalized recommendation combining Hindsight RECALL + REFLECT + OpenRouter
        rec_res = client.post(
            "/api/ai/recommend",
            json={
                "bank_id": bank_id,
                "company_id": company_id,
                "customer_id": customer_id,
                "customer_name": "ABC Technologies",
                "customer_industry": "FinTech",
                "deal_id": deal_id,
                "deal_name": "ABC Onboarding Suite",
                "deal_stage": "NEGOTIATION",
                "deal_amount": 120000,
                "competitors": "Competitor X",
                "latest_interaction": "Customer asked how quickly onboarding can start.",
                "use_memory": True,
            },
        )
        assert rec_res.status_code == 200, rec_res.text
        rec_data = rec_res.json()
        assert rec_data["memory_used"] is True
        assert len(rec_data["recalled_memories"]) >= 1
        assert len(rec_data["recommendations"]) >= 1
    finally:
        asyncio.run(manager.delete_bank(bank_id))
