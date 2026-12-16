from typing import Any
from pydantic import BaseModel, Field


class AnalyzeInteractionRequest(BaseModel):
    company_id: str
    customer_id: str
    customer_name: str
    deal_id: str
    deal_name: str
    interaction_type: str = "MEETING"
    notes: str = Field(..., min_length=1)
    competitors_known: str | None = None
    deal_stage: str | None = None


class InteractionAnalysisResult(BaseModel):
    sentiment: str
    objections: list[str] = Field(default_factory=list)
    buying_signals: list[str] = Field(default_factory=list)
    competitors: list[str] = Field(default_factory=list)
    pricing_concerns: list[str] = Field(default_factory=list)
    stakeholder_concerns: list[str] = Field(default_factory=list)
    urgency: str = "medium"
    risk_level: str = "medium"
    opportunities: list[str] = Field(default_factory=list)
    follow_up_requirements: list[str] = Field(default_factory=list)
    recommended_actions: list[str] = Field(default_factory=list)
    summary: str


class RetainMemoryRequest(BaseModel):
    bank_id: str
    company_id: str
    customer_id: str
    customer_name: str | None = None
    deal_id: str
    deal_name: str | None = None
    interaction_id: str
    content: str = Field(..., min_length=1)
    memory_category: str = "interaction"
    source: str = "crm_interaction"
    timestamp: str | None = None
    metadata: dict[str, str] = Field(default_factory=dict)
    tags: list[str] = Field(default_factory=list)


class RetainOutcomeRequest(BaseModel):
    bank_id: str
    company_id: str
    customer_id: str
    customer_name: str | None = None
    deal_id: str
    deal_name: str | None = None
    outcome_id: str
    outcome: str
    strategy_used: str | None = None
    feedback: str | None = None


class RetainMemoryResponse(BaseModel):
    success: bool
    bank_id: str
    items_count: int = 0
    document_id: str | None = None
    detail: str | None = None


class MemoryItem(BaseModel):
    id: str | None = None
    text: str
    type: str | None = None
    context: str | None = None
    document_id: str | None = None
    mentioned_at: str | None = None
    tags: list[str] = Field(default_factory=list)
    metadata: dict[str, Any] = Field(default_factory=dict)


class RecallMemoryRequest(BaseModel):
    bank_id: str
    company_id: str
    query: str = Field(..., min_length=1)
    customer_id: str | None = None
    deal_id: str | None = None
    tags: list[str] = Field(default_factory=list)
    max_tokens: int = 2048


class RecallMemoryResponse(BaseModel):
    bank_id: str
    query: str
    results: list[MemoryItem] = Field(default_factory=list)
    count: int = 0


class ReflectMemoryRequest(BaseModel):
    bank_id: str
    company_id: str
    query: str = Field(..., min_length=1)
    context: str | None = None
    customer_id: str | None = None
    deal_id: str | None = None
    budget: str = "low"


class ReflectMemoryResponse(BaseModel):
    bank_id: str
    query: str
    reflection: str
    facts: list[MemoryItem] = Field(default_factory=list)


class ListMemoriesResponse(BaseModel):
    bank_id: str
    items: list[MemoryItem] = Field(default_factory=list)
    total: int = 0


class RecommendDealRequest(BaseModel):
    bank_id: str
    company_id: str
    customer_id: str
    customer_name: str
    customer_industry: str | None = None
    customer_preferences: str | None = None
    deal_id: str
    deal_name: str
    deal_stage: str
    deal_amount: float | None = None
    competitors: str | None = None
    latest_interaction: str | None = None
    use_memory: bool = True


class StructuredRecommendationOutput(BaseModel):
    recommendations: list[str] = Field(default_factory=list)
    reasoning: str
    priority: str = "MEDIUM"
    historical_evidence_summary: str
    confidence_and_limitations: str


class RecommendDealResponse(BaseModel):
    deal_id: str
    memory_used: bool
    recommendations: list[str] = Field(default_factory=list)
    reasoning: str
    priority: str
    historical_evidence_summary: str
    confidence_and_limitations: str
    recalled_memories: list[MemoryItem] = Field(default_factory=list)
    reflection_summary: str | None = None


class MeetingPrepRequest(BaseModel):
    bank_id: str
    company_id: str
    customer_id: str
    customer_name: str
    customer_industry: str | None = None
    stakeholder_info: str | None = None
    customer_preferences: str | None = None
    deal_id: str
    deal_name: str
    deal_stage: str
    deal_amount: float | None = None
    competitors: str | None = None
    recent_interactions: list[str] = Field(default_factory=list)


class MeetingPrepStructuredOutput(BaseModel):
    customer_background: str
    previous_interaction_summary: str
    unresolved_objections: list[str] = Field(default_factory=list)
    competitor_information: list[str] = Field(default_factory=list)
    stakeholder_concerns: list[str] = Field(default_factory=list)
    previous_promises: list[str] = Field(default_factory=list)
    pending_follow_ups: list[str] = Field(default_factory=list)
    potential_risks: list[str] = Field(default_factory=list)
    suggested_questions: list[str] = Field(default_factory=list)
    recommended_talking_points: list[str] = Field(default_factory=list)
    suggested_next_action: str


class MeetingPrepResponse(MeetingPrepStructuredOutput):
    deal_id: str
    supporting_memories: list[MemoryItem] = Field(default_factory=list)


class RiskAnalysisRequest(BaseModel):
    bank_id: str
    company_id: str
    customer_id: str
    customer_name: str
    deal_id: str
    deal_name: str
    deal_stage: str
    deal_amount: float | None = None
    competitors: str | None = None
    days_since_last_interaction: int | None = None
    recent_interactions: list[str] = Field(default_factory=list)


class RiskAnalysisStructuredOutput(BaseModel):
    risk_score: int = Field(..., ge=0, le=100)
    risk_level: str
    reasons: list[str] = Field(default_factory=list)
    verified_business_facts: list[str] = Field(default_factory=list)
    ai_risk_estimates: list[str] = Field(default_factory=list)
    recommended_mitigation: list[str] = Field(default_factory=list)


class RiskAnalysisResponse(RiskAnalysisStructuredOutput):
    deal_id: str
    supporting_evidence: list[MemoryItem] = Field(default_factory=list)


class AssistantQueryRequest(BaseModel):
    bank_id: str
    company_id: str
    question: str = Field(..., min_length=1)
    customer_id: str | None = None
    customer_name: str | None = None
    deal_id: str | None = None
    deal_name: str | None = None
    crm_context: str | None = None


class AssistantQueryResponse(BaseModel):
    question: str
    answer: str
    has_historical_evidence: bool
    supporting_memories: list[MemoryItem] = Field(default_factory=list)
    reflection_context: str | None = None
