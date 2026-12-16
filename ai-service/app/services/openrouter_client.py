from typing import Any
import httpx
from openai import (
    APIConnectionError,
    APIStatusError,
    APITimeoutError,
    AsyncOpenAI,
    AuthenticationError,
    NotFoundError,
    RateLimitError,
)
from pydantic import BaseModel, ValidationError

from app.config import Settings
from app.schemas.health import LlmProviderStatus


class OpenRouterError(Exception):
    """Domain error surfaced when OpenRouter configuration or inference fails."""

    def __init__(self, message: str, status_code: int = 502) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code


class OpenRouterService:
    """OpenAI-compatible client targeting OpenRouter with capability validation."""

    def __init__(self, settings: Settings) -> None:
        self._settings = settings
        self._model_capabilities_cache: dict[str, list[str]] = {}

    @property
    def is_configured(self) -> bool:
        return bool(
            self._settings.ai_provider.strip().lower() == "openrouter"
            and self._settings.openrouter_api_key
            and self._settings.openrouter_api_key.strip()
            and self._settings.openrouter_model
            and self._settings.openrouter_model.strip()
        )

    def _build_headers(self) -> dict[str, str]:
        headers: dict[str, str] = {}
        if self._settings.openrouter_site_url and self._settings.openrouter_site_url.strip():
            headers["HTTP-Referer"] = self._settings.openrouter_site_url.strip()
        if self._settings.openrouter_app_name and self._settings.openrouter_app_name.strip():
            headers["X-Title"] = self._settings.openrouter_app_name.strip()
        return headers

    def _require_ready(self) -> str:
        provider = self._settings.ai_provider.strip().lower()
        if provider != "openrouter":
            raise OpenRouterError(f"Unsupported AI_PROVIDER '{self._settings.ai_provider}'. Expected 'openrouter'.", 400)
        if not self._settings.openrouter_api_key or not self._settings.openrouter_api_key.strip():
            raise OpenRouterError("OPENROUTER_API_KEY is not configured.", 503)
        if not self._settings.openrouter_model or not self._settings.openrouter_model.strip():
            raise OpenRouterError("OPENROUTER_MODEL is not configured.", 503)
        return self._settings.openrouter_model.strip()

    def create_client(self) -> AsyncOpenAI:
        self._require_ready()
        return AsyncOpenAI(
            base_url=self._settings.openrouter_base_url.rstrip("/"),
            api_key=self._settings.openrouter_api_key.strip(),
            timeout=self._settings.openrouter_timeout_seconds,
            default_headers=self._build_headers() or None,
        )

    async def verify_auth(self) -> LlmProviderStatus:
        """Check OpenRouter configuration and API key validity without inventing results."""
        if not self._settings.openrouter_api_key or not self._settings.openrouter_api_key.strip():
            return LlmProviderStatus(
                provider=self._settings.ai_provider,
                status="NOT_CONFIGURED",
                configured=False,
                base_url=self._settings.openrouter_base_url,
                model=self._settings.openrouter_model,
                detail="OPENROUTER_API_KEY is not set in environment",
            )
        if not self._settings.openrouter_model or not self._settings.openrouter_model.strip():
            return LlmProviderStatus(
                provider=self._settings.ai_provider,
                status="NOT_CONFIGURED",
                configured=False,
                base_url=self._settings.openrouter_base_url,
                model=None,
                detail="OPENROUTER_MODEL is not set in environment",
            )

        url = f"{self._settings.openrouter_base_url.rstrip('/')}/auth/key"
        headers = {"Authorization": f"Bearer {self._settings.openrouter_api_key.strip()}"}
        try:
            async with httpx.AsyncClient(timeout=min(self._settings.openrouter_timeout_seconds, 10.0)) as client:
                response = await client.get(url, headers=headers)
            if response.status_code == 200:
                return LlmProviderStatus(
                    provider=self._settings.ai_provider,
                    status="CONNECTED",
                    configured=True,
                    base_url=self._settings.openrouter_base_url,
                    model=self._settings.openrouter_model,
                    detail="Authenticated with OpenRouter API",
                )
            if response.status_code in (401, 403):
                return LlmProviderStatus(
                    provider=self._settings.ai_provider,
                    status="AUTH_ERROR",
                    configured=True,
                    base_url=self._settings.openrouter_base_url,
                    model=self._settings.openrouter_model,
                    detail="OpenRouter rejected the configured API key",
                )
            return LlmProviderStatus(
                provider=self._settings.ai_provider,
                status="DEGRADED",
                configured=True,
                base_url=self._settings.openrouter_base_url,
                model=self._settings.openrouter_model,
                detail=f"OpenRouter auth check returned HTTP {response.status_code}",
            )
        except Exception as exc:
            return LlmProviderStatus(
                provider=self._settings.ai_provider,
                status="DOWN",
                configured=True,
                base_url=self._settings.openrouter_base_url,
                model=self._settings.openrouter_model,
                detail=f"{type(exc).__name__}: {exc}",
            )

    async def validate_model_capabilities(
        self,
        *,
        require_structured_output: bool = True,
        require_tools: bool = False,
    ) -> list[str]:
        """Validate via OpenRouter /models that the configured model supports required capabilities."""
        model_id = self._require_ready()
        if model_id not in self._model_capabilities_cache:
            url = f"{self._settings.openrouter_base_url.rstrip('/')}/models"
            headers = {"Authorization": f"Bearer {self._settings.openrouter_api_key.strip()}"}
            try:
                async with httpx.AsyncClient(timeout=min(self._settings.openrouter_timeout_seconds, 15.0)) as client:
                    response = await client.get(url, headers=headers)
            except httpx.TimeoutException as exc:
                raise OpenRouterError(f"Timed out querying OpenRouter model capabilities: {exc}", 504) from exc
            except httpx.HTTPError as exc:
                raise OpenRouterError(f"Failed to query OpenRouter models endpoint: {exc}", 502) from exc

            if response.status_code in (401, 403):
                raise OpenRouterError("Invalid OpenRouter API key", 401)
            if response.status_code == 429:
                raise OpenRouterError("OpenRouter rate limit exceeded while checking model capabilities", 429)
            if response.status_code >= 400:
                raise OpenRouterError(f"OpenRouter models lookup failed with HTTP {response.status_code}", 502)

            models = response.json().get("data", [])
            matched = next((m for m in models if m.get("id") == model_id), None)
            if matched is None:
                raise OpenRouterError(f"Configured model '{model_id}' is unavailable on OpenRouter", 400)
            self._model_capabilities_cache[model_id] = list(matched.get("supported_parameters") or [])

        supported = self._model_capabilities_cache[model_id]
        if require_structured_output and not (
            "structured_outputs" in supported or "response_format" in supported
        ):
            raise OpenRouterError(
                f"Model '{model_id}' does not support structured outputs or response_format",
                400,
            )
        if require_tools and "tools" not in supported:
            raise OpenRouterError(
                f"Model '{model_id}' does not support tool calling",
                400,
            )
        return supported

    async def generate_text(self, prompt: str, system_prompt: str = "You are a helpful AI assistant.") -> str:
        model_id = self._require_ready()
        client = self.create_client()
        try:
            completion = await client.chat.completions.create(
                model=model_id,
                messages=[
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": prompt},
                ],
                temperature=0.2,
            )
            content = completion.choices[0].message.content if completion.choices else None
            if not content:
                raise OpenRouterError("OpenRouter returned an empty completion", 502)
            return content.strip()
        except Exception as exc:
            raise self._translate_openai_exception(exc) from exc
        finally:
            await client.close()

    async def generate_structured(
        self,
        prompt: str,
        system_prompt: str,
        response_model: type[BaseModel],
    ) -> BaseModel:
        """Generate and validate structured JSON output against a Pydantic schema."""
        model_id = self._require_ready()
        supported = await self.validate_model_capabilities(require_structured_output=True)
        client = self.create_client()

        schema = response_model.model_json_schema()
        response_format: dict[str, Any]
        if "structured_outputs" in supported:
            response_format = {
                "type": "json_schema",
                "json_schema": {
                    "name": response_model.__name__,
                    "strict": False,
                    "schema": schema,
                },
            }
        else:
            response_format = {"type": "json_object"}

        try:
            completion = await client.chat.completions.create(
                model=model_id,
                messages=[
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": prompt},
                ],
                response_format=response_format,
                temperature=0.1,
            )
            raw = completion.choices[0].message.content if completion.choices else None
            if not raw:
                raise OpenRouterError("OpenRouter returned empty structured output", 502)
            cleaned = self._extract_json_text(raw)
            return response_model.model_validate_json(cleaned)
        except OpenRouterError:
            raise
        except ValidationError as exc:
            raise OpenRouterError(f"OpenRouter returned invalid schema payload: {exc}", 502) from exc
        except Exception as exc:
            raise self._translate_openai_exception(exc) from exc
        finally:
            await client.close()

    @staticmethod
    def _extract_json_text(raw: str) -> str:
        text = raw.strip()
        if text.startswith("```"):
            lines = text.splitlines()
            if lines and lines[0].startswith("```"):
                lines = lines[1:]
            if lines and lines[-1].strip() == "```":
                lines = lines[:-1]
            text = "\n".join(lines).strip()
        return text

    @staticmethod
    def _translate_openai_exception(exc: Exception) -> OpenRouterError:
        if isinstance(exc, OpenRouterError):
            return exc
        if isinstance(exc, AuthenticationError):
            return OpenRouterError("Invalid OpenRouter API key", 401)
        if isinstance(exc, RateLimitError):
            return OpenRouterError("OpenRouter rate limit exceeded. Please retry shortly.", 429)
        if isinstance(exc, NotFoundError):
            return OpenRouterError(f"Requested OpenRouter model was not found: {exc}", 404)
        if isinstance(exc, APITimeoutError):
            return OpenRouterError("OpenRouter request timed out", 504)
        if isinstance(exc, APIConnectionError):
            return OpenRouterError(f"Failed to connect to OpenRouter: {exc}", 502)
        if isinstance(exc, APIStatusError):
            return OpenRouterError(f"OpenRouter API error (HTTP {exc.status_code}): {exc.message}", exc.status_code)
        return OpenRouterError(f"Unexpected OpenRouter error: {exc}", 502)
