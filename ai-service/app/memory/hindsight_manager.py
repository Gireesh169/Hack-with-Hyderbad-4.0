from datetime import datetime, timezone
from typing import Any

from hindsight_client import Hindsight

from app.config import Settings
from app.schemas.ai import (
    ListMemoriesResponse,
    MemoryItem,
    RecallMemoryResponse,
    ReflectMemoryResponse,
    RetainMemoryResponse,
)
from app.schemas.health import HindsightStatus


class HindsightServiceError(Exception):
    """Raised when Hindsight operations fail or credentials are missing."""

    def __init__(self, message: str, status_code: int = 502) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code


class HindsightMemoryManager:
    """Wrapper over the official Hindsight Python SDK enforcing tenant isolation."""

    def __init__(self, settings: Settings) -> None:
        self._settings = settings

    @property
    def is_configured(self) -> bool:
        return bool(self._settings.hindsight_api_key and self._settings.hindsight_api_key.strip())

    def create_client(self) -> Hindsight:
        if not self.is_configured:
            raise ValueError("HINDSIGHT_API_KEY is not configured")
        return Hindsight(
            base_url=self._settings.hindsight_base_url,
            api_key=self._settings.hindsight_api_key.strip(),
            timeout=30.0,
        )

    async def check_connection(self) -> HindsightStatus:
        """Verify Hindsight Cloud connectivity without failing when credentials are absent."""
        if not self.is_configured:
            return HindsightStatus(
                status="NOT_CONFIGURED",
                configured=False,
                base_url=self._settings.hindsight_base_url,
                detail="HINDSIGHT_API_KEY is not set in environment",
            )

        client = self.create_client()
        try:
            version_info = await client.aget_version()
            api_version = getattr(version_info, "api_version", None)
            return HindsightStatus(
                status="CONNECTED",
                configured=True,
                base_url=self._settings.hindsight_base_url,
                api_version=api_version,
                detail="Connected to Hindsight API",
            )
        except Exception as exc:
            return HindsightStatus(
                status="DOWN",
                configured=True,
                base_url=self._settings.hindsight_base_url,
                detail=f"{type(exc).__name__}: {exc}",
            )
        finally:
            await client.aclose()

    async def ensure_company_bank(self, bank_id: str, company_name: str | None = None) -> None:
        """Ensure the company-scoped Hindsight memory bank exists."""
        client = self._require_client()
        try:
            await client.acreate_bank(
                bank_id=bank_id,
                name=company_name or f"DealMind Bank {bank_id}",
                mission=(
                    "Store and reason over B2B sales interactions, customer objections, "
                    "competitor mentions, buying signals, and verified deal outcomes."
                ),
            )
        except Exception as exc:
            raise HindsightServiceError(f"Failed to initialize Hindsight bank '{bank_id}': {exc}") from exc
        finally:
            await client.aclose()

    async def retain_interaction(
        self,
        *,
        bank_id: str,
        company_id: str,
        customer_id: str,
        deal_id: str,
        interaction_id: str,
        content: str,
        customer_name: str | None = None,
        deal_name: str | None = None,
        memory_category: str = "interaction",
        source: str = "crm_interaction",
        timestamp: str | None = None,
        metadata: dict[str, str] | None = None,
        extra_tags: list[str] | None = None,
    ) -> RetainMemoryResponse:
        client = self._require_client()
        now_iso = timestamp or datetime.now(timezone.utc).isoformat()
        tags = self._build_scope_tags(
            company_id=company_id,
            customer_id=customer_id,
            deal_id=deal_id,
            extra=[f"interaction:{interaction_id}", f"category:{memory_category}", *(extra_tags or [])],
        )
        merged_metadata: dict[str, str] = {
            "company_id": company_id,
            "customer_id": customer_id,
            "deal_id": deal_id,
            "interaction_id": interaction_id,
            "source": source,
            "timestamp": now_iso,
            "memory_category": memory_category,
        }
        if customer_name:
            merged_metadata["customer_name"] = customer_name
        if deal_name:
            merged_metadata["deal_name"] = deal_name
        if metadata:
            merged_metadata.update({k: str(v) for k, v in metadata.items()})

        document_id = f"interaction-{interaction_id}"
        context_str = f"Company {company_id} | Customer {customer_name or customer_id} | Deal {deal_name or deal_id}"

        try:
            await client.acreate_bank(bank_id=bank_id, name=f"DealMind {company_id}")
            result = await client.aretain(
                bank_id=bank_id,
                content=content,
                timestamp=now_iso,
                context=context_str,
                document_id=document_id,
                metadata=merged_metadata,
                tags=tags,
                retain_async=False,
            )
            return RetainMemoryResponse(
                success=bool(getattr(result, "success", True)),
                bank_id=getattr(result, "bank_id", bank_id) or bank_id,
                items_count=int(getattr(result, "items_count", 1) or 0),
                document_id=document_id,
                detail="Interaction retained in Hindsight",
            )
        except Exception as exc:
            raise HindsightServiceError(f"Hindsight retain failed: {exc}") from exc
        finally:
            await client.aclose()

    async def retain_deal_outcome(
        self,
        *,
        bank_id: str,
        company_id: str,
        customer_id: str,
        deal_id: str,
        outcome_id: str,
        outcome: str,
        customer_name: str | None = None,
        deal_name: str | None = None,
        strategy_used: str | None = None,
        feedback: str | None = None,
    ) -> RetainMemoryResponse:
        client = self._require_client()
        now_iso = datetime.now(timezone.utc).isoformat()
        document_id = f"outcome-{outcome_id}"
        tags = self._build_scope_tags(
            company_id=company_id,
            customer_id=customer_id,
            deal_id=deal_id,
            extra=[f"outcome_type:{outcome}", "category:deal_outcome"],
        )
        content_parts = [
            f"VERIFIED DEAL OUTCOME: {outcome}",
            f"Deal: {deal_name or deal_id}",
            f"Customer: {customer_name or customer_id}",
        ]
        if strategy_used:
            content_parts.append(f"Strategy Used: {strategy_used}")
        if feedback:
            content_parts.append(f"Outcome Feedback: {feedback}")
        content = "\n".join(content_parts)

        metadata = {
            "company_id": company_id,
            "customer_id": customer_id,
            "deal_id": deal_id,
            "outcome_id": outcome_id,
            "outcome_type": outcome,
            "source": "verified_deal_outcome",
            "timestamp": now_iso,
            "memory_category": "deal_outcome",
        }
        try:
            await client.acreate_bank(bank_id=bank_id, name=f"DealMind {company_id}")
            result = await client.aretain(
                bank_id=bank_id,
                content=content,
                timestamp=now_iso,
                context=f"Verified deal outcome for {deal_name or deal_id}",
                document_id=document_id,
                metadata=metadata,
                tags=tags,
                retain_async=False,
            )
            return RetainMemoryResponse(
                success=bool(getattr(result, "success", True)),
                bank_id=getattr(result, "bank_id", bank_id) or bank_id,
                items_count=int(getattr(result, "items_count", 1) or 0),
                document_id=document_id,
                detail="Verified deal outcome retained in Hindsight",
            )
        except Exception as exc:
            raise HindsightServiceError(f"Hindsight outcome retain failed: {exc}") from exc
        finally:
            await client.aclose()

    async def recall_memories(
        self,
        *,
        bank_id: str,
        company_id: str,
        query: str,
        customer_id: str | None = None,
        deal_id: str | None = None,
        extra_tags: list[str] | None = None,
        max_tokens: int = 2048,
    ) -> RecallMemoryResponse:
        client = self._require_client()
        tags = self._build_scope_tags(
            company_id=company_id,
            customer_id=customer_id,
            deal_id=deal_id,
            extra=extra_tags,
        )
        try:
            response = await client.arecall(
                bank_id=bank_id,
                query=query,
                max_tokens=max_tokens,
                tags=tags,
                tags_match="all_strict",
            )
            raw_results = list(getattr(response, "results", None) or [])
            items = [self._to_memory_item(r) for r in raw_results]
            return RecallMemoryResponse(
                bank_id=bank_id,
                query=query,
                results=items,
                count=len(items),
            )
        except Exception as exc:
            raise HindsightServiceError(f"Hindsight recall failed: {exc}") from exc
        finally:
            await client.aclose()

    async def reflect_on_memories(
        self,
        *,
        bank_id: str,
        company_id: str,
        query: str,
        context: str | None = None,
        customer_id: str | None = None,
        deal_id: str | None = None,
        budget: str = "low",
    ) -> ReflectMemoryResponse:
        client = self._require_client()
        tags = self._build_scope_tags(
            company_id=company_id,
            customer_id=customer_id,
            deal_id=deal_id,
        )
        try:
            response = await client.areflect(
                bank_id=bank_id,
                query=query,
                budget=budget,
                context=context,
                tags=tags,
                tags_match="all_strict",
                include_facts=True,
            )
            reflection_text = getattr(response, "text", None) or ""
            facts = self._extract_reflect_facts(getattr(response, "based_on", None))
            return ReflectMemoryResponse(
                bank_id=bank_id,
                query=query,
                reflection=reflection_text,
                facts=facts,
            )
        except Exception as exc:
            raise HindsightServiceError(f"Hindsight reflect failed: {exc}") from exc
        finally:
            await client.aclose()

    async def list_memories(
        self,
        *,
        bank_id: str,
        company_id: str,
        customer_id: str | None = None,
        deal_id: str | None = None,
        limit: int = 50,
        offset: int = 0,
    ) -> ListMemoriesResponse:
        client = self._require_client()
        tags = self._build_scope_tags(
            company_id=company_id,
            customer_id=customer_id,
            deal_id=deal_id,
        )
        try:
            response = await client.alist_memories(
                bank_id=bank_id,
                limit=limit,
                offset=offset,
                tags=tags,
                tags_match="all",
            )
            raw_items = list(getattr(response, "items", None) or [])
            items = [self._to_memory_item(item) for item in raw_items]
            total = int(getattr(response, "total", len(items)) or len(items))
            return ListMemoriesResponse(bank_id=bank_id, items=items, total=total)
        except Exception as exc:
            raise HindsightServiceError(f"Hindsight list_memories failed: {exc}") from exc
        finally:
            await client.aclose()

    async def delete_bank(self, bank_id: str) -> None:
        """Delete a memory bank (primarily for test cleanup)."""
        client = self._require_client()
        try:
            await client.adelete_bank(bank_id=bank_id)
        finally:
            await client.aclose()

    def _require_client(self) -> Hindsight:
        try:
            return self.create_client()
        except ValueError as exc:
            raise HindsightServiceError(str(exc), status_code=503) from exc

    @staticmethod
    def _build_scope_tags(
        *,
        company_id: str,
        customer_id: str | None = None,
        deal_id: str | None = None,
        extra: list[str] | None = None,
    ) -> list[str]:
        tags = [f"company:{company_id}"]
        if customer_id:
            tags.append(f"customer:{customer_id}")
        if deal_id:
            tags.append(f"deal:{deal_id}")
        if extra:
            for tag in extra:
                if tag and tag not in tags:
                    tags.append(tag)
        return tags

    @staticmethod
    def _to_memory_item(raw: Any) -> MemoryItem:
        mentioned = getattr(raw, "mentioned_at", None) or getattr(raw, "var_date", None)
        if mentioned is not None and not isinstance(mentioned, str):
            mentioned = str(mentioned)
        return MemoryItem(
            id=getattr(raw, "id", None),
            text=getattr(raw, "text", "") or "",
            type=getattr(raw, "type", None),
            context=getattr(raw, "context", None),
            document_id=getattr(raw, "document_id", None),
            mentioned_at=mentioned,
            tags=list(getattr(raw, "tags", None) or []),
            metadata=dict(getattr(raw, "metadata", None) or {}),
        )

    @classmethod
    def _extract_reflect_facts(cls, based_on: Any) -> list[MemoryItem]:
        if not based_on:
            return []
        facts: list[MemoryItem] = []
        if isinstance(based_on, dict):
            for entries in based_on.values():
                if isinstance(entries, list):
                    for entry in entries:
                        facts.append(cls._to_memory_item(entry))
        elif hasattr(based_on, "memories") and isinstance(based_on.memories, list):
            for entry in based_on.memories:
                facts.append(cls._to_memory_item(entry))
        return facts
