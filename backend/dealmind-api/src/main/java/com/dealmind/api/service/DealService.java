package com.dealmind.api.service;

import com.dealmind.api.dto.DealDtos.*;
import com.dealmind.api.entity.*;
import com.dealmind.api.exception.BadRequestException;
import com.dealmind.api.exception.ForbiddenException;
import com.dealmind.api.exception.ResourceNotFoundException;
import com.dealmind.api.repository.*;
import com.dealmind.api.security.AuthenticatedUser;
import com.dealmind.api.security.SecurityUtils;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.UUID;

@Service
public class DealService {

    private static final long STALLED_THRESHOLD_DAYS = 14;

    private final DealRepository dealRepository;
    private final CompanyRepository companyRepository;
    private final CustomerRepository customerRepository;
    private final UserRepository userRepository;
    private final InteractionRepository interactionRepository;
    private final RecommendationRepository recommendationRepository;
    private final DealOutcomeRepository dealOutcomeRepository;
    private final AiServiceClient aiServiceClient;

    public DealService(
            DealRepository dealRepository,
            CompanyRepository companyRepository,
            CustomerRepository customerRepository,
            UserRepository userRepository,
            InteractionRepository interactionRepository,
            RecommendationRepository recommendationRepository,
            DealOutcomeRepository dealOutcomeRepository,
            AiServiceClient aiServiceClient
    ) {
        this.dealRepository = dealRepository;
        this.companyRepository = companyRepository;
        this.customerRepository = customerRepository;
        this.userRepository = userRepository;
        this.interactionRepository = interactionRepository;
        this.recommendationRepository = recommendationRepository;
        this.dealOutcomeRepository = dealOutcomeRepository;
        this.aiServiceClient = aiServiceClient;
    }

    @Transactional(readOnly = true)
    public List<DealResponse> listDeals(DealStage stage, String riskLevel, String search) {
        AuthenticatedUser principal = SecurityUtils.currentUser();
        UUID assignedFilter = principal.isAdmin() ? null : principal.getUserId();
        String riskUpper = (riskLevel == null || riskLevel.isBlank())
                ? ""
                : riskLevel.trim().toUpperCase();
        String searchPattern = (search == null || search.isBlank())
                ? ""
                : "%" + search.trim().toLowerCase() + "%";

        return dealRepository.searchDeals(
                principal.getCompanyId(),
                assignedFilter,
                stage,
                riskUpper,
                searchPattern
        ).stream().map(DealService::toResponse).toList();
    }

    @Transactional
    public DealResponse createDeal(DealRequest request) {
        AuthenticatedUser principal = SecurityUtils.currentUser();
        Company company = companyRepository.findById(principal.getCompanyId())
                .orElseThrow(() -> new ResourceNotFoundException("Company not found"));

        Customer customer = customerRepository.findByIdAndCompanyId(request.customerId(), principal.getCompanyId())
                .orElseThrow(() -> new ResourceNotFoundException("Customer not found"));

        User owner = resolveDealOwner(principal, request.assignedUserId());

        Deal deal = new Deal();
        deal.setCompany(company);
        deal.setCustomer(customer);
        deal.setAssignedUser(owner);
        applyDealFields(deal, request);
        deal = dealRepository.save(deal);
        return toResponse(deal);
    }

    @Transactional(readOnly = true)
    public DealResponse getDeal(UUID dealId) {
        Deal deal = findAuthorizedDeal(dealId);
        return toResponse(deal);
    }

    @Transactional
    public DealResponse updateDeal(UUID dealId, DealRequest request) {
        AuthenticatedUser principal = SecurityUtils.currentUser();
        Deal deal = findAuthorizedDeal(dealId);

        if (!deal.getCustomer().getId().equals(request.customerId())) {
            Customer newCustomer = customerRepository.findByIdAndCompanyId(request.customerId(), principal.getCompanyId())
                    .orElseThrow(() -> new ResourceNotFoundException("Customer not found"));
            deal.setCustomer(newCustomer);
        }

        if (request.assignedUserId() != null && principal.isAdmin()) {
            deal.setAssignedUser(resolveDealOwner(principal, request.assignedUserId()));
        }

        applyDealFields(deal, request);
        deal = dealRepository.save(deal);
        return toResponse(deal);
    }

    @Transactional
    public DealResponse updateStage(UUID dealId, DealStage stage) {
        Deal deal = findAuthorizedDeal(dealId);
        deal.setStage(stage);
        deal.setStatus(Deal.resolveStatusForStage(stage));
        deal.setProbability(defaultProbability(stage));
        deal = dealRepository.save(deal);
        return toResponse(deal);
    }

    @Transactional
    public DealOutcomeResponse recordOutcome(UUID dealId, DealOutcomeRequest request) {
        Deal deal = findAuthorizedDeal(dealId);
        String normalizedOutcome = request.outcome().trim().toUpperCase();
        DealStage targetStage;
        if ("CLOSED_WON".equals(normalizedOutcome) || "WON".equals(normalizedOutcome)) {
            targetStage = DealStage.CLOSED_WON;
            normalizedOutcome = "CLOSED_WON";
        } else if ("CLOSED_LOST".equals(normalizedOutcome) || "LOST".equals(normalizedOutcome)) {
            targetStage = DealStage.CLOSED_LOST;
            normalizedOutcome = "CLOSED_LOST";
        } else {
            throw new BadRequestException("Outcome must be CLOSED_WON or CLOSED_LOST");
        }

        deal.setStage(targetStage);
        deal.setStatus(Deal.resolveStatusForStage(targetStage));
        deal.setProbability(targetStage == DealStage.CLOSED_WON ? 100 : 0);
        dealRepository.save(deal);

        DealOutcome outcome = new DealOutcome();
        outcome.setCompany(deal.getCompany());
        outcome.setDeal(deal);
        outcome.setOutcome(normalizedOutcome);
        outcome.setStrategyUsed(trimOrNull(request.strategyUsed()));
        outcome.setFeedback(trimOrNull(request.feedback()));
        outcome.setHindsightRetained(false);
        outcome = dealOutcomeRepository.save(outcome);

        java.util.Map<String, Object> retainOutcomePayload = new java.util.LinkedHashMap<>();
        retainOutcomePayload.put("bank_id", deal.getCompany().getHindsightBankId());
        retainOutcomePayload.put("company_id", deal.getCompany().getId().toString());
        retainOutcomePayload.put("customer_id", deal.getCustomer().getId().toString());
        retainOutcomePayload.put("customer_name", deal.getCustomer().getName());
        retainOutcomePayload.put("deal_id", deal.getId().toString());
        retainOutcomePayload.put("deal_name", deal.getDealName());
        retainOutcomePayload.put("outcome_id", outcome.getId().toString());
        retainOutcomePayload.put("outcome", outcome.getOutcome());
        retainOutcomePayload.put("strategy_used", outcome.getStrategyUsed());
        retainOutcomePayload.put("feedback", outcome.getFeedback());

        var retainResult = aiServiceClient.postSafely("/api/ai/retain-outcome", retainOutcomePayload);
        if (retainResult.isPresent() && Boolean.TRUE.equals(retainResult.get().get("success"))) {
            outcome.setHindsightRetained(true);
            outcome = dealOutcomeRepository.save(outcome);
        }

        return toOutcomeResponse(outcome);
    }

    @Transactional(readOnly = true)
    public DealTimelineResponse getTimeline(UUID dealId) {
        Deal deal = findAuthorizedDeal(dealId);
        UUID companyId = deal.getCompany().getId();

        List<TimelineEvent> events = new ArrayList<>();

        events.add(new TimelineEvent(
                deal.getId(),
                "DEAL_CREATED",
                "Deal created: " + deal.getDealName(),
                deal.getDescription() != null ? deal.getDescription() : "Pipeline opportunity initialized",
                deal.getAssignedUser().getName(),
                "Stage: " + deal.getStage() + " | Value: " + deal.getAmount() + " " + deal.getCurrency(),
                deal.getCreatedAt()
        ));

        for (Interaction interaction : interactionRepository.findByDealIdAndCompanyIdOrderByInteractionDateDesc(dealId, companyId)) {
            String meta = interaction.getSentiment() != null
                    ? "Sentiment: " + interaction.getSentiment()
                    : "AI analyzed: " + interaction.isAiAnalyzed();
            events.add(new TimelineEvent(
                    interaction.getId(),
                    "INTERACTION_" + interaction.getInteractionType().name(),
                    interaction.getInteractionType().name() + " logged",
                    interaction.getNotes(),
                    interaction.getUser().getName(),
                    meta,
                    interaction.getInteractionDate()
            ));
        }

        for (Recommendation rec : recommendationRepository.findByDealIdAndCompanyIdOrderByCreatedAtDesc(dealId, companyId)) {
            events.add(new TimelineEvent(
                    rec.getId(),
                    "AI_RECOMMENDATION",
                    "AI Recommendation (" + rec.getPriority() + ")",
                    rec.getRecommendation(),
                    "DealMind AI",
                    rec.getReasoning(),
                    rec.getCreatedAt()
            ));
        }

        List<DealOutcomeResponse> outcomes = dealOutcomeRepository
                .findByDealIdAndCompanyIdOrderByCreatedAtDesc(dealId, companyId)
                .stream()
                .map(DealService::toOutcomeResponse)
                .toList();

        for (DealOutcomeResponse outcome : outcomes) {
            events.add(new TimelineEvent(
                    outcome.id(),
                    "DEAL_OUTCOME",
                    "Outcome recorded: " + outcome.outcome(),
                    outcome.strategyUsed() != null ? outcome.strategyUsed() : outcome.feedback(),
                    deal.getAssignedUser().getName(),
                    outcome.feedback(),
                    outcome.createdAt()
            ));
        }

        events.sort(Comparator.comparing(TimelineEvent::timestamp).reversed());
        return new DealTimelineResponse(toResponse(deal), events, outcomes);
    }

    public Deal findAuthorizedDeal(UUID dealId) {
        AuthenticatedUser principal = SecurityUtils.currentUser();
        Deal deal = dealRepository.findByIdAndCompanyId(dealId, principal.getCompanyId())
                .orElseThrow(() -> new ResourceNotFoundException("Deal not found"));

        if (!principal.isAdmin() && !deal.getAssignedUser().getId().equals(principal.getUserId())) {
            throw new ForbiddenException("You do not have access to this deal");
        }
        return deal;
    }

    private User resolveDealOwner(AuthenticatedUser principal, UUID requestedUserId) {
        UUID ownerId = (principal.isAdmin() && requestedUserId != null)
                ? requestedUserId
                : principal.getUserId();
        return userRepository.findByIdAndCompanyId(ownerId, principal.getCompanyId())
                .orElseThrow(() -> new ResourceNotFoundException("Assigned user not found in company"));
    }

    private static void applyDealFields(Deal deal, DealRequest request) {
        deal.setDealName(request.dealName().trim());
        deal.setAmount(request.amount());
        deal.setCurrency(request.currency() != null && !request.currency().isBlank()
                ? request.currency().trim().toUpperCase()
                : "USD");

        DealStage targetStage = request.stage() != null ? request.stage() : deal.getStage();
        if (targetStage == null) {
            targetStage = DealStage.LEAD;
        }
        deal.setStage(targetStage);
        deal.setStatus(Deal.resolveStatusForStage(targetStage));

        if (request.probability() != null) {
            deal.setProbability(request.probability());
        } else if (deal.getProbability() == null) {
            deal.setProbability(defaultProbability(targetStage));
        }

        deal.setCompetitors(trimOrNull(request.competitors()));
        deal.setDescription(trimOrNull(request.description()));
        deal.setExpectedCloseDate(request.expectedCloseDate());

        if (request.riskScore() != null) {
            deal.setRiskScore(request.riskScore());
        }
        if (request.riskLevel() != null && !request.riskLevel().isBlank()) {
            deal.setRiskLevel(request.riskLevel().trim().toUpperCase());
        }
    }

    private static int defaultProbability(DealStage stage) {
        return switch (stage) {
            case LEAD -> 15;
            case QUALIFICATION -> 35;
            case PROPOSAL -> 55;
            case NEGOTIATION -> 75;
            case CLOSED_WON -> 100;
            case CLOSED_LOST -> 0;
        };
    }

    public static boolean isStalled(Deal deal) {
        if (!"ACTIVE".equals(deal.getStatus())) {
            return false;
        }
        Instant anchor = deal.getLastInteractionAt() != null ? deal.getLastInteractionAt() : deal.getCreatedAt();
        if (anchor == null) {
            return false;
        }
        return anchor.isBefore(Instant.now().minus(STALLED_THRESHOLD_DAYS, ChronoUnit.DAYS));
    }

    public static DealSummary toSummary(Deal deal) {
        return new DealSummary(
                deal.getId(),
                deal.getDealName(),
                deal.getAmount(),
                deal.getCurrency(),
                deal.getStage(),
                deal.getStatus(),
                deal.getProbability(),
                deal.getRiskLevel(),
                deal.getRiskScore(),
                deal.getExpectedCloseDate(),
                deal.getLastInteractionAt(),
                isStalled(deal)
        );
    }

    public static DealResponse toResponse(Deal deal) {
        return new DealResponse(
                deal.getId(),
                deal.getCompany().getId(),
                deal.getCustomer().getId(),
                deal.getCustomer().getName(),
                deal.getAssignedUser().getId(),
                deal.getAssignedUser().getName(),
                deal.getDealName(),
                deal.getAmount(),
                deal.getCurrency(),
                deal.getStage(),
                deal.getStatus(),
                deal.getProbability(),
                deal.getCompetitors(),
                deal.getDescription(),
                deal.getExpectedCloseDate(),
                deal.getRiskScore(),
                deal.getRiskLevel(),
                deal.getLastInteractionAt(),
                isStalled(deal),
                deal.getCreatedAt()
        );
    }

    public static DealOutcomeResponse toOutcomeResponse(DealOutcome outcome) {
        return new DealOutcomeResponse(
                outcome.getId(),
                outcome.getDeal().getId(),
                outcome.getOutcome(),
                outcome.getStrategyUsed(),
                outcome.getFeedback(),
                outcome.isHindsightRetained(),
                outcome.getCreatedAt()
        );
    }

    private static String normalizeFilter(String value) {
        return (value == null || value.isBlank()) ? null : value.trim();
    }

    private static String trimOrNull(String value) {
        return (value == null || value.isBlank()) ? null : value.trim();
    }
}
