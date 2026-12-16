from app.memory.hindsight_manager import HindsightMemoryManager, HindsightServiceError
from app.schemas.ai import (
    AnalyzeInteractionRequest,
    AssistantQueryRequest,
    AssistantQueryResponse,
    InteractionAnalysisResult,
    MeetingPrepRequest,
    MeetingPrepResponse,
    MeetingPrepStructuredOutput,
    MemoryItem,
    RecommendDealRequest,
    RecommendDealResponse,
    RiskAnalysisRequest,
    RiskAnalysisResponse,
    RiskAnalysisStructuredOutput,
    StructuredRecommendationOutput,
)
from app.services.openrouter_client import OpenRouterService


class DealIntelligenceAgent:
    """Orchestrates OpenRouter reasoning with Hindsight persistent memory."""

    def __init__(self, llm: OpenRouterService, memory: HindsightMemoryManager) -> None:
        self._llm = llm
        self._memory = memory

    async def analyze_interaction(self, req: AnalyzeInteractionRequest) -> InteractionAnalysisResult:
        system_prompt = (
            "You are DealMind AI, an enterprise B2B sales intelligence analyst. "
            "Extract only facts grounded in the provided interaction text. Never invent competitors, "
            "objections, or signals not implied by the notes. Return valid JSON matching the schema."
        )
        user_prompt = (
            f"Customer: {req.customer_name}\n"
            f"Deal: {req.deal_name} (Stage: {req.deal_stage or 'UNKNOWN'})\n"
            f"Known Competitors: {req.competitors_known or 'None'}\n"
            f"Interaction Type: {req.interaction_type}\n"
            f"Interaction Notes:\n{req.notes}\n\n"
            "Extract: sentiment, objections, buying_signals, competitors, pricing_concerns, "
            "stakeholder_concerns, urgency (low/medium/high), risk_level (low/medium/high), "
            "opportunities, follow_up_requirements, recommended_actions, and a concise summary."
        )
        result = await self._llm.generate_structured(
            prompt=user_prompt,
            system_prompt=system_prompt,
            response_model=InteractionAnalysisResult,
        )
        return InteractionAnalysisResult.model_validate(result)

    async def generate_recommendation(self, req: RecommendDealRequest) -> RecommendDealResponse:
        recalled_memories: list[MemoryItem] = []
        reflection_summary: str | None = None

        if req.use_memory and self._memory.is_configured:
            try:
                customer_recall = await self._memory.recall_memories(
                    bank_id=req.bank_id,
                    company_id=req.company_id,
                    customer_id=req.customer_id,
                    query=f"{req.customer_name} {req.deal_name} objections pricing competitors preferences",
                )
                company_recall = await self._memory.recall_memories(
                    bank_id=req.bank_id,
                    company_id=req.company_id,
                    query=f"verified deal outcome strategy {req.customer_industry or ''} {req.competitors or ''} pricing onboarding",
                )
                recalled_memories = self._dedupe_memories(
                    [*customer_recall.results, *company_recall.results]
                )
                if recalled_memories:
                    reflect_res = await self._memory.reflect_on_memories(
                        bank_id=req.bank_id,
                        company_id=req.company_id,
                        query=(
                            f"What objection-handling strategies succeeded or failed in past deals similar to "
                            f"{req.deal_name} for {req.customer_name}?"
                        ),
                        context=req.latest_interaction,
                    )
                    reflection_summary = reflect_res.reflection or None
            except HindsightServiceError:
                recalled_memories = []
                reflection_summary = None

        memory_context = self._format_memories(recalled_memories)
        system_prompt = (
            "You are DealMind AI, a self-learning deal intelligence strategist. "
            "CRITICAL RULE: Never invent previous interactions or historical deal outcomes. "
            "If historical memory evidence is empty, explicitly state in historical_evidence_summary "
            "that no verified historical evidence was available. When historical evidence IS provided, "
            "cite it concretely in reasoning and historical_evidence_summary."
        )
        user_prompt = (
            f"Customer: {req.customer_name} (Industry: {req.customer_industry or 'Unknown'})\n"
            f"Preferences: {req.customer_preferences or 'Not recorded'}\n"
            f"Deal: {req.deal_name} | Stage: {req.deal_stage} | Amount: {req.deal_amount or 'N/A'}\n"
            f"Competitors: {req.competitors or 'None recorded'}\n"
            f"Latest Interaction: {req.latest_interaction or 'None provided'}\n\n"
            f"Recalled Historical Memories ({len(recalled_memories)} items):\n{memory_context}\n\n"
            f"Hindsight Reflection:\n{reflection_summary or 'No cross-deal reflection available.'}\n\n"
            "Produce actionable recommendations, clear reasoning, priority (LOW/MEDIUM/HIGH/CRITICAL), "
            "historical_evidence_summary, and confidence_and_limitations."
        )

        structured = await self._llm.generate_structured(
            prompt=user_prompt,
            system_prompt=system_prompt,
            response_model=StructuredRecommendationOutput,
        )
        validated = StructuredRecommendationOutput.model_validate(structured)

        return RecommendDealResponse(
            deal_id=req.deal_id,
            memory_used=bool(req.use_memory and recalled_memories),
            recommendations=validated.recommendations,
            reasoning=validated.reasoning,
            priority=validated.priority.upper(),
            historical_evidence_summary=validated.historical_evidence_summary,
            confidence_and_limitations=validated.confidence_and_limitations,
            recalled_memories=recalled_memories,
            reflection_summary=reflection_summary,
        )

    async def generate_meeting_prep(self, req: MeetingPrepRequest) -> MeetingPrepResponse:
        recalled: list[MemoryItem] = []
        if self._memory.is_configured:
            try:
                recall_res = await self._memory.recall_memories(
                    bank_id=req.bank_id,
                    company_id=req.company_id,
                    customer_id=req.customer_id,
                    query=f"{req.customer_name} {req.deal_name} objections promises follow-up stakeholders competitors",
                )
                recalled = recall_res.results
            except HindsightServiceError:
                recalled = []

        system_prompt = (
            "You are DealMind AI preparing an executive meeting brief. "
            "Use only the provided CRM records and recalled memories. Do not fabricate commitments or history."
        )
        interactions_block = "\n".join(f"- {note}" for note in req.recent_interactions) or "None recorded"
        user_prompt = (
            f"Customer: {req.customer_name} (Industry: {req.customer_industry or 'Unknown'})\n"
            f"Stakeholders: {req.stakeholder_info or 'Not recorded'}\n"
            f"Preferences: {req.customer_preferences or 'Not recorded'}\n"
            f"Deal: {req.deal_name} | Stage: {req.deal_stage} | Amount: {req.deal_amount or 'N/A'}\n"
            f"Competitors: {req.competitors or 'None'}\n"
            f"Recent CRM Interactions:\n{interactions_block}\n\n"
            f"Recalled Hindsight Memories:\n{self._format_memories(recalled)}\n\n"
            "Generate a structured pre-meeting intelligence brief."
        )

        structured = await self._llm.generate_structured(
            prompt=user_prompt,
            system_prompt=system_prompt,
            response_model=MeetingPrepStructuredOutput,
        )
        validated = MeetingPrepStructuredOutput.model_validate(structured)
        return MeetingPrepResponse(
            deal_id=req.deal_id,
            supporting_memories=recalled,
            **validated.model_dump(),
        )

    async def analyze_deal_risk(self, req: RiskAnalysisRequest) -> RiskAnalysisResponse:
        recalled: list[MemoryItem] = []
        if self._memory.is_configured:
            try:
                recall_res = await self._memory.recall_memories(
                    bank_id=req.bank_id,
                    company_id=req.company_id,
                    customer_id=req.customer_id,
                    query=f"{req.customer_name} {req.deal_name} risk delay objection competitor lost",
                )
                recalled = recall_res.results
            except HindsightServiceError:
                recalled = []

        system_prompt = (
            "You are DealMind AI evaluating deal risk. Clearly separate verified_business_facts "
            "(from CRM data and memories) from ai_risk_estimates. Never invent facts."
        )
        interactions_block = "\n".join(f"- {note}" for note in req.recent_interactions) or "None recorded"
        user_prompt = (
            f"Deal: {req.deal_name} | Customer: {req.customer_name}\n"
            f"Stage: {req.deal_stage} | Amount: {req.deal_amount or 'N/A'}\n"
            f"Competitors: {req.competitors or 'None'}\n"
            f"Days Since Last Interaction: {req.days_since_last_interaction if req.days_since_last_interaction is not None else 'Unknown'}\n"
            f"Recent Interactions:\n{interactions_block}\n\n"
            f"Recalled Historical Memories:\n{self._format_memories(recalled)}\n\n"
            "Compute risk_score (0-100), risk_level (LOW/MEDIUM/HIGH/CRITICAL), reasons, "
            "verified_business_facts, ai_risk_estimates, and recommended_mitigation."
        )

        structured = await self._llm.generate_structured(
            prompt=user_prompt,
            system_prompt=system_prompt,
            response_model=RiskAnalysisStructuredOutput,
        )
        validated = RiskAnalysisStructuredOutput.model_validate(structured)
        return RiskAnalysisResponse(
            deal_id=req.deal_id,
            supporting_evidence=recalled,
            risk_score=validated.risk_score,
            risk_level=validated.risk_level.upper(),
            reasons=validated.reasons,
            verified_business_facts=validated.verified_business_facts,
            ai_risk_estimates=validated.ai_risk_estimates,
            recommended_mitigation=validated.recommended_mitigation,
        )

    async def answer_question(self, req: AssistantQueryRequest) -> AssistantQueryResponse:
        recalled: list[MemoryItem] = []
        reflection_context: str | None = None

        if self._memory.is_configured:
            try:
                recall_res = await self._memory.recall_memories(
                    bank_id=req.bank_id,
                    company_id=req.company_id,
                    customer_id=req.customer_id,
                    deal_id=req.deal_id,
                    query=req.question,
                )
                recalled = recall_res.results
                if recalled:
                    reflect_res = await self._memory.reflect_on_memories(
                        bank_id=req.bank_id,
                        company_id=req.company_id,
                        customer_id=req.customer_id,
                        query=req.question,
                        context=req.crm_context,
                    )
                    reflection_context = reflect_res.reflection or None
            except HindsightServiceError:
                recalled = []

        has_evidence = bool(recalled)
        system_prompt = (
            "You are DealMind AI, an evidence-grounded sales intelligence assistant. "
            "Answer strictly using the recalled Hindsight memories and CRM context provided. "
            "If no historical memories exist, state clearly that no historical evidence was found "
            "and never fabricate past interactions."
        )
        user_prompt = (
            f"Question: {req.question}\n"
            f"Customer: {req.customer_name or 'Unspecified'} | Deal: {req.deal_name or 'Unspecified'}\n"
            f"CRM Context: {req.crm_context or 'None provided'}\n\n"
            f"Recalled Memories ({len(recalled)}):\n{self._format_memories(recalled)}\n\n"
            f"Hindsight Reflection:\n{reflection_context or 'None'}"
        )
        answer = await self._llm.generate_text(prompt=user_prompt, system_prompt=system_prompt)
        return AssistantQueryResponse(
            question=req.question,
            answer=answer,
            has_historical_evidence=has_evidence,
            supporting_memories=recalled,
            reflection_context=reflection_context,
        )

    @staticmethod
    def _format_memories(memories: list[MemoryItem]) -> str:
        if not memories:
            return "No historical memories retrieved."
        lines = []
        for idx, item in enumerate(memories, start=1):
            meta_str = ", ".join(f"{k}={v}" for k, v in item.metadata.items()) if item.metadata else ""
            lines.append(f"{idx}. [{item.type or 'memory'}] {item.text} ({meta_str})")
        return "\n".join(lines)

    @staticmethod
    def _dedupe_memories(memories: list[MemoryItem]) -> list[MemoryItem]:
        seen: set[str] = set()
        unique: list[MemoryItem] = []
        for mem in memories:
            key = mem.id or mem.text
            if key not in seen:
                seen.add(key)
                unique.append(mem)
        return unique
