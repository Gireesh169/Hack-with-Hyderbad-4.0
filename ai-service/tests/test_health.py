from fastapi.testclient import TestClient

from app.config import Settings, get_settings
from app.main import create_app


def test_health_endpoint_reports_up_without_keys():
    app = create_app()
    app.dependency_overrides[get_settings] = lambda: Settings(
        hindsight_api_key=None,
        openrouter_api_key=None,
        openrouter_model=None,
    )
    client = TestClient(app)

    response = client.get("/health")
    assert response.status_code == 200
    payload = response.json()
    assert payload["status"] == "UP"
    assert payload["service"] == "dealmind-ai-service"
    assert payload["hindsight"]["status"] == "NOT_CONFIGURED"
    assert payload["hindsight"]["configured"] is False
    assert payload["llm"]["provider"] == "openrouter"
    assert payload["llm"]["status"] == "NOT_CONFIGURED"
    assert payload["llm"]["configured"] is False
