package com.dealmind.api.service;

import com.dealmind.api.dto.InteractionDtos.*;
import com.dealmind.api.entity.Deal;
import com.dealmind.api.entity.Interaction;
import com.dealmind.api.entity.User;
import com.dealmind.api.exception.ResourceNotFoundException;
import com.dealmind.api.repository.DealRepository;
import com.dealmind.api.repository.InteractionRepository;
import com.dealmind.api.repository.UserRepository;
import com.dealmind.api.security.AuthenticatedUser;
import com.dealmind.api.security.SecurityUtils;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

@Service
public class InteractionService {

    private final InteractionRepository interactionRepository;
    private final DealService dealService;
    private final DealRepository dealRepository;
    private final UserRepository userRepository;
    private final AiServiceClient aiServiceClient;

    public InteractionService(
            InteractionRepository interactionRepository,
            DealService dealService,
            DealRepository dealRepository,
            UserRepository userRepository,
            AiServiceClient aiServiceClient
    ) {
        this.interactionRepository = interactionRepository;
        this.dealService = dealService;
        this.dealRepository = dealRepository;
        this.userRepository = userRepository;
        this.aiServiceClient = aiServiceClient;
    }

    @Transactional(readOnly = true)
    public List<InteractionResponse> listInteractions(UUID dealId, UUID customerId) {
        AuthenticatedUser principal = SecurityUtils.currentUser();
        UUID assignedFilter = principal.isAdmin() ? null : principal.getUserId();

        return interactionRepository.findFiltered(
                principal.getCompanyId(),
                dealId,
                customerId,
                assignedFilter
        ).stream().map(InteractionService::toResponse).toList();
    }

    @Transactional
    public InteractionResponse createInteraction(InteractionRequest request) {
        AuthenticatedUser principal = SecurityUtils.currentUser();
        Deal deal = dealService.findAuthorizedDeal(request.dealId());
        User user = userRepository.findByIdAndCompanyId(principal.getUserId(), principal.getCompanyId())
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        Instant interactionDate = request.interactionDate() != null ? request.interactionDate() : Instant.now();

        Interaction interaction = new Interaction();
        interaction.setCompany(deal.getCompany());
        interaction.setDeal(deal);
        interaction.setCustomer(deal.getCustomer());
        interaction.setUser(user);
        interaction.setInteractionType(request.interactionType());
        interaction.setNotes(request.notes().trim());
        interaction.setFollowUpCommitment(trimOrNull(request.followUpCommitment()));
        interaction.setFollowUpDate(request.followUpDate());
        interaction.setInteractionDate(interactionDate);
        interaction.setAiAnalyzed(false);
        interaction.setHindsightRetained(false);

        // 1. Always persist original CRM interaction in PostgreSQL first
        interaction = interactionRepository.save(interaction);

        if (deal.getLastInteractionAt() == null || interactionDate.isAfter(deal.getLastInteractionAt())) {
            deal.setLastInteractionAt(interactionDate);
            dealRepository.save(deal);
        }

        // 2. Gracefully analyze via OpenRouter and retain in Hindsight (never lose interaction on AI outage)
        enrichAndRetain(interaction, deal);

        return toResponse(interactionRepository.save(interaction));
    }

    private void enrichAndRetain(Interaction interaction, Deal deal) {
        Map<String, Object> analyzePayload = new LinkedHashMap<>();
        analyzePayload.put("company_id", deal.getCompany().getId().toString());
        analyzePayload.put("customer_id", deal.getCustomer().getId().toString());
        analyzePayload.put("customer_name", deal.getCustomer().getName());
        analyzePayload.put("deal_id", deal.getId().toString());
        analyzePayload.put("deal_name", deal.getDealName());
        analyzePayload.put("interaction_type", interaction.getInteractionType().name());
        analyzePayload.put("notes", interaction.getNotes());
        analyzePayload.put("competitors_known", deal.getCompetitors());
        analyzePayload.put("deal_stage", deal.getStage().name());

        Optional<Map<String, Object>> analysisOpt = aiServiceClient.postSafely("/api/ai/analyze", analyzePayload);
        analysisOpt.ifPresent(analysis -> {
            interaction.setAiAnalyzed(true);
            interaction.setSentiment(asString(analysis.get("sentiment")));
            interaction.setExtractedObjections(joinList(analysis.get("objections")));
            interaction.setExtractedBuyingSignals(joinList(analysis.get("buying_signals")));
            interaction.setExtractedCompetitors(joinList(analysis.get("competitors")));
        });

        StringBuilder memoryText = new StringBuilder();
        memoryText.append(interaction.getInteractionType().name())
                .append(" with ").append(deal.getCustomer().getName())
                .append(" on deal '").append(deal.getDealName()).append("': ")
                .append(interaction.getNotes());
        if (interaction.getFollowUpCommitment() != null) {
            memoryText.append(" Follow-up commitment: ").append(interaction.getFollowUpCommitment());
        }
        if (interaction.isAiAnalyzed()) {
            memoryText.append(" Extracted sentiment=").append(interaction.getSentiment());
            if (interaction.getExtractedObjections() != null) {
                memoryText.append(" | Objections=").append(interaction.getExtractedObjections());
            }
            if (interaction.getExtractedBuyingSignals() != null) {
                memoryText.append(" | BuyingSignals=").append(interaction.getExtractedBuyingSignals());
            }
            if (interaction.getExtractedCompetitors() != null) {
                memoryText.append(" | Competitors=").append(interaction.getExtractedCompetitors());
            }
        }

        Map<String, Object> retainPayload = new LinkedHashMap<>();
        retainPayload.put("bank_id", deal.getCompany().getHindsightBankId());
        retainPayload.put("company_id", deal.getCompany().getId().toString());
        retainPayload.put("customer_id", deal.getCustomer().getId().toString());
        retainPayload.put("customer_name", deal.getCustomer().getName());
        retainPayload.put("deal_id", deal.getId().toString());
        retainPayload.put("deal_name", deal.getDealName());
        retainPayload.put("interaction_id", interaction.getId().toString());
        retainPayload.put("content", memoryText.toString());
        retainPayload.put("memory_category", "interaction");
        retainPayload.put("source", "crm_" + interaction.getInteractionType().name().toLowerCase());
        retainPayload.put("timestamp", interaction.getInteractionDate().toString());

        Optional<Map<String, Object>> retainOpt = aiServiceClient.postSafely("/api/ai/retain", retainPayload);
        retainOpt.ifPresent(res -> {
            if (Boolean.TRUE.equals(res.get("success"))) {
                interaction.setHindsightRetained(true);
            }
        });
    }

    private static String asString(Object value) {
        return value != null ? String.valueOf(value) : null;
    }

    private static String joinList(Object value) {
        if (value instanceof List<?> list && !list.isEmpty()) {
            return String.join("; ", list.stream().map(String::valueOf).toList());
        }
        return null;
    }

    public static InteractionResponse toResponse(Interaction interaction) {
        return new InteractionResponse(
                interaction.getId(),
                interaction.getCompany().getId(),
                interaction.getDeal().getId(),
                interaction.getDeal().getDealName(),
                interaction.getCustomer().getId(),
                interaction.getCustomer().getName(),
                interaction.getUser().getId(),
                interaction.getUser().getName(),
                interaction.getInteractionType(),
                interaction.getNotes(),
                interaction.getFollowUpCommitment(),
                interaction.getFollowUpDate(),
                interaction.isAiAnalyzed(),
                interaction.isHindsightRetained(),
                interaction.getSentiment(),
                interaction.getExtractedObjections(),
                interaction.getExtractedBuyingSignals(),
                interaction.getExtractedCompetitors(),
                interaction.getInteractionDate(),
                interaction.getCreatedAt()
        );
    }

    private static String trimOrNull(String value) {
        return (value == null || value.isBlank()) ? null : value.trim();
    }
}
