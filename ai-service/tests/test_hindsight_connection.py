import asyncio
from unittest.mock import AsyncMock, MagicMock, patch

import pytest

from app.config import Settings
from app.memory.hindsight_manager import HindsightMemoryManager


def test_hindsight_missing_api_key_returns_not_configured():
    settings = Settings(hindsight_api_key="")
    manager = HindsightMemoryManager(settings)

    with pytest.raises(ValueError, match="HINDSIGHT_API_KEY"):
        manager.create_client()

    status = asyncio.run(manager.check_connection())
    assert status.status == "NOT_CONFIGURED"
    assert status.configured is False


def test_hindsight_connection_success_with_mocked_sdk():
    settings = Settings(
        hindsight_base_url="https://api.hindsight.vectorize.io",
        hindsight_api_key="test-key",
    )
    manager = HindsightMemoryManager(settings)

    mock_version = MagicMock(api_version="1.3.2")
    mock_client = MagicMock()
    mock_client.aget_version = AsyncMock(return_value=mock_version)
    mock_client.aclose = AsyncMock()

    with patch("app.memory.hindsight_manager.Hindsight", return_value=mock_client):
        status = asyncio.run(manager.check_connection())

    assert status.status == "CONNECTED"
    assert status.configured is True
    assert status.api_version == "1.3.2"
    mock_client.aclose.assert_awaited_once()


@pytest.mark.skipif(
    not Settings().hindsight_api_key,
    reason="HINDSIGHT_API_KEY not provided in environment or .env for live Hindsight Cloud test",
)
def test_hindsight_live_cloud_connection():
    settings = Settings()
    manager = HindsightMemoryManager(settings)
    status = asyncio.run(manager.check_connection())
    assert status.status == "CONNECTED", f"Expected CONNECTED, got {status}"
