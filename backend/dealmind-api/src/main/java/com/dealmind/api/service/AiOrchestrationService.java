package com.dealmind.api.service;

import com.dealmind.api.entity.*;
import com.dealmind.api.exception.BadRequestException;
import com.dealmind.api.repository.*;
import com.dealmind.api.security.AuthenticatedUser;
import com.dealmind.api.security.SecurityUtils;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.*;

@Service
public class AiOrchestrationService {

    private final DealService dealService;
    private final DealRepository dealRepository;
    private final InteractionRepository interactionRepository;
    private final RecommendationRepository recommendationRepository;
    private final CompanyRepository companyRepository;
    private final AiServiceClient aiServiceClient;

    public AiOrchestrationService(
            DealService dealService,
            DealRepository dealRepository,
            InteractionRepository interactionRepository,
            RecommendationRepository recommendationRepository,
            CompanyRepository companyRepository,
            AiServiceClient aiServiceClient
    ) {
        this.dealService = dealService;
        this.dealRepository = dealRepository;
        this.interactionRepository = interactionRepository;
        this.recommendationRepository = recommendationRepository;
        this.companyRepository = companyRepository;
        this.aiServiceClient = aiServiceClient;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> analyzeLatestInteraction(UUID dealId, String overrideNotes) {
        Deal deal = dealService.findAuthorizedDeal(dealId);
        List<Interaction> interactions = interactionRepository
                .findByDealIdAndCompanyIdOrderByInteractionDateDesc(dealId, deal.getCompany().getId());

        String notes = (overrideNotes != null && !overrideNotes.isBlank())
                ? overrideNotes.trim()
                : interactions.isEmpty() ? null : interactions.get(0).getNotes();
        if (notes == null) {
            throw new BadRequestException("No interaction notes found to analyze for this deal");
        }

        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("company_id", deal.getCompany().getId().toString());
        payload.put("customer_id", deal.getCustomer().getId().toString());
        payload.put("customer_name", deal.getCustomer().getName());
        payload.put("deal_id", deal.getId().toString());
        payload.put("deal_name", deal.getDealName());
        payload.put("interaction_type", interactions.isEmpty() ? "MEETING" : interactions.get(0).getInteractionType().name());
        payload.put("notes", notes);
        payload.put("competitors_known", deal.getCompetitors());
        payload.put("deal_stage", deal.getStage().name());

        return aiServiceClient.postRequired("/api/ai/analyze", payload);
    }

    @Transactional
    public Map<String, Object> generateRecommendation(UUID dealId, boolean useMemory) {
        Deal deal = dealService.findAuthorizedDeal(dealId);
        Customer customer = deal.getCustomer();
        List<Interaction> interactions = interactionRepository
                .findByDealIdAndCompanyIdOrderByInteractionDateDesc(dealId, deal.getCompany().getId());

        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("bank_id", deal.getCompany().getHindsightBankId());
        payload.put("company_id", deal.getCompany().getId().toString());
        payload.put("customer_id", customer.getId().toString());
        payload.put("customer_name", customer.getName());
        payload.put("customer_industry", customer.getIndustry());
        payload.put("customer_preferences", customer.getPreferences());
        payload.put("deal_id", deal.getId().toString());
        payload.put("deal_name", deal.getDealName());
        payload.put("deal_stage", deal.getStage().name());
        payload.put("deal_amount", deal.getAmount());
        payload.put("competitors", deal.getCompetitors());
        payload.put("latest_interaction", interactions.isEmpty() ? null : interactions.get(0).getNotes());
        payload.put("use_memory", useMemory);

        Map<String, Object> aiResponse = aiServiceClient.postRequired("/api/ai/recommend", payload);

        if (aiResponse.get("recommendations") instanceof List<?> recs && !recs.isEmpty()) {
            Recommendation rec = new Recommendation();
            rec.setCompany(deal.getCompany());
            rec.setDeal(deal);
            rec.setRecommendation(String.join("\n", recs.stream().map(String::valueOf).toList()));
            rec.setReasoning(asString(aiResponse.get("reasoning")));
            String priority = asString(aiResponse.get("priority"));
            rec.setPriority(priority != null ? priority : "MEDIUM");
            rec.setHistoricalEvidence(asString(aiResponse.get("historical_evidence_summary")));
            recommendationRepository.save(rec);
        }

        return aiResponse;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> recallForDeal(UUID dealId, String query) {
        Deal deal = dealService.findAuthorizedDeal(dealId);
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("bank_id", deal.getCompany().getHindsightBankId());
        payload.put("company_id", deal.getCompany().getId().toString());
        payload.put("customer_id", deal.getCustomer().getId().toString());
        payload.put("query", (query != null && !query.isBlank())
                ? query.trim()
                : deal.getCustomer().getName() + " " + deal.getDealName() + " objections competitors preferences");
        return aiServiceClient.postRequired("/api/ai/recall", payload);
    }

    @Transactional(readOnly = true)
    public Map<String, Object> reflectForDeal(UUID dealId, String query) {
        Deal deal = dealService.findAuthorizedDeal(dealId);
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("bank_id", deal.getCompany().getHindsightBankId());
        payload.put("company_id", deal.getCompany().getId().toString());
        payload.put("query", (query != null && !query.isBlank())
                ? query.trim()
                : "What sales strategies succeeded or failed in historical deals similar to " + deal.getDealName() + "?");
        return aiServiceClient.postRequired("/api/ai/reflect", payload);
    }

    @Transactional(readOnly = true)
    public Map<String, Object> generateMeetingPrep(UUID dealId) {
        Deal deal = dealService.findAuthorizedDeal(dealId);
        Customer customer = deal.getCustomer();
        List<String> recentNotes = interactionRepository
                .findByDealIdAndCompanyIdOrderByInteractionDateDesc(dealId, deal.getCompany().getId())
                .stream()
                .limit(10)
                .map(i -> "[" + i.getInteractionType() + "] " + i.getNotes())
                .toList();

        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("bank_id", deal.getCompany().getHindsightBankId());
        payload.put("company_id", deal.getCompany().getId().toString());
        payload.put("customer_id", customer.getId().toString());
        payload.put("customer_name", customer.getName());
        payload.put("customer_industry", customer.getIndustry());
        payload.put("stakeholder_info", customer.getStakeholderInfo());
        payload.put("customer_preferences", customer.getPreferences());
        payload.put("deal_id", deal.getId().toString());
        payload.put("deal_name", deal.getDealName());
        payload.put("deal_stage", deal.getStage().name());
        payload.put("deal_amount", deal.getAmount());
        payload.put("competitors", deal.getCompetitors());
        payload.put("recent_interactions", recentNotes);

        return aiServiceClient.postRequired("/api/ai/meeting-prep", payload);
    }

    @Transactional
    public Map<String, Object> analyzeDealRisk(UUID dealId) {
        Deal deal = dealService.findAuthorizedDeal(dealId);
        List<String> recentNotes = interactionRepository
                .findByDealIdAndCompanyIdOrderByInteractionDateDesc(dealId, deal.getCompany().getId())
                .stream()
                .limit(10)
                .map(i -> "[" + i.getInteractionType() + "] " + i.getNotes())
                .toList();

        Instant anchor = deal.getLastInteractionAt() != null ? deal.getLastInteractionAt() : deal.getCreatedAt();
        long daysSince = anchor != null ? ChronoUnit.DAYS.between(anchor, Instant.now()) : 0;

        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("bank_id", deal.getCompany().getHindsightBankId());
        payload.put("company_id", deal.getCompany().getId().toString());
        payload.put("customer_id", deal.getCustomer().getId().toString());
        payload.put("customer_name", deal.getCustomer().getName());
        payload.put("deal_id", deal.getId().toString());
        payload.put("deal_name", deal.getDealName());
        payload.put("deal_stage", deal.getStage().name());
        payload.put("deal_amount", deal.getAmount());
        payload.put("competitors", deal.getCompetitors());
        payload.put("days_since_last_interaction", daysSince);
        payload.put("recent_interactions", recentNotes);

        Map<String, Object> risk = aiServiceClient.postRequired("/api/ai/risk-analysis", payload);
        if (risk.get("risk_score") instanceof Number num) {
            deal.setRiskScore(num.intValue());
        }
        if (risk.get("risk_level") != null) {
            deal.setRiskLevel(String.valueOf(risk.get("risk_level")).toUpperCase());
        }
        dealRepository.save(deal);
        return risk;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> askAssistant(String question, UUID dealId, UUID customerId) {
        AuthenticatedUser principal = SecurityUtils.currentUser();
        Company company = companyRepository.findById(principal.getCompanyId())
                .orElseThrow(() -> new BadRequestException("Company not found"));

        String customerName = null;
        String dealName = null;
        StringBuilder crmContext = new StringBuilder();
        UUID resolvedCustomerId = customerId;

        if (dealId != null) {
            Deal deal = dealService.findAuthorizedDeal(dealId);
            dealName = deal.getDealName();
            customerName = deal.getCustomer().getName();
            resolvedCustomerId = deal.getCustomer().getId();
            crmContext.append("Deal=").append(deal.getDealName())
                    .append(", Stage=").append(deal.getStage())
                    .append(", Amount=").append(deal.getAmount()).append(" ").append(deal.getCurrency())
                    .append(", Competitors=").append(deal.getCompetitors());
        }

        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("bank_id", company.getHindsightBankId());
        payload.put("company_id", company.getId().toString());
        payload.put("question", question);
        payload.put("customer_id", resolvedCustomerId != null ? resolvedCustomerId.toString() : null);
        payload.put("customer_name", customerName);
        payload.put("deal_id", dealId != null ? dealId.toString() : null);
        payload.put("deal_name", dealName);
        payload.put("crm_context", crmContext.isEmpty() ? null : crmContext.toString());

        return aiServiceClient.postRequired("/api/ai/assistant", payload);
    }

    @Transactional(readOnly = true)
    public Map<String, Object> listCompanyMemories(UUID customerId, UUID dealId, int limit) {
        AuthenticatedUser principal = SecurityUtils.currentUser();
        Company company = companyRepository.findById(principal.getCompanyId())
                .orElseThrow(() -> new BadRequestException("Company not found"));

        StringBuilder query = new StringBuilder("/api/ai/memories?bank_id=")
                .append(company.getHindsightBankId())
                .append("&company_id=").append(company.getId())
                .append("&limit=").append(limit);
        if (customerId != null) {
            query.append("&customer_id=").append(customerId);
        }
        if (dealId != null) {
            query.append("&deal_id=").append(dealId);
        }
        return aiServiceClient.getRequired(query.toString());
    }

    private static String asString(Object value) {
        return value != null ? String.valueOf(value) : null;
    }
}
