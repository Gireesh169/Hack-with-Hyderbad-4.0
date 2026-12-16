package com.dealmind.api.service;

import com.dealmind.api.dto.AnalyticsDtos.*;
import com.dealmind.api.dto.InteractionDtos;
import com.dealmind.api.entity.Deal;
import com.dealmind.api.entity.DealStage;
import com.dealmind.api.entity.Interaction;
import com.dealmind.api.entity.Recommendation;
import com.dealmind.api.repository.CustomerRepository;
import com.dealmind.api.repository.DealRepository;
import com.dealmind.api.repository.InteractionRepository;
import com.dealmind.api.repository.RecommendationRepository;
import com.dealmind.api.security.AuthenticatedUser;
import com.dealmind.api.security.SecurityUtils;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.*;

@Service
public class AnalyticsService {

    private static final DateTimeFormatter MONTH_FORMAT = DateTimeFormatter.ofPattern("yyyy-MM").withZone(ZoneOffset.UTC);

    private final CustomerRepository customerRepository;
    private final DealRepository dealRepository;
    private final InteractionRepository interactionRepository;
    private final RecommendationRepository recommendationRepository;

    public AnalyticsService(
            CustomerRepository customerRepository,
            DealRepository dealRepository,
            InteractionRepository interactionRepository,
            RecommendationRepository recommendationRepository
    ) {
        this.customerRepository = customerRepository;
        this.dealRepository = dealRepository;
        this.interactionRepository = interactionRepository;
        this.recommendationRepository = recommendationRepository;
    }

    @Transactional(readOnly = true)
    public DashboardResponse getDashboardAnalytics() {
        AuthenticatedUser principal = SecurityUtils.currentUser();
        UUID companyId = principal.getCompanyId();
        UUID assignedFilter = principal.isAdmin() ? null : principal.getUserId();

        long totalCustomers = customerRepository.countByCompanyId(companyId);
        List<Deal> deals = dealRepository.searchDeals(companyId, assignedFilter, null, "", "");
        List<Interaction> interactions = interactionRepository.findFiltered(companyId, null, null, assignedFilter);
        List<Recommendation> recommendations = recommendationRepository.findByCompanyIdOrderByCreatedAtDesc(companyId);

        long totalDeals = deals.size();
        long activeDeals = deals.stream().filter(d -> "ACTIVE".equals(d.getStatus())).count();
        long negotiationDeals = deals.stream().filter(d -> d.getStage() == DealStage.NEGOTIATION).count();
        long wonDeals = deals.stream().filter(d -> d.getStage() == DealStage.CLOSED_WON).count();
        long lostDeals = deals.stream().filter(d -> d.getStage() == DealStage.CLOSED_LOST).count();

        long closedTotal = wonDeals + lostDeals;
        double winRate = closedTotal > 0 ? Math.round((wonDeals * 1000.0) / closedTotal) / 10.0 : 0.0;

        BigDecimal totalPipelineValue = deals.stream()
                .filter(d -> "ACTIVE".equals(d.getStatus()))
                .map(Deal::getAmount)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        BigDecimal wonPipelineValue = deals.stream()
                .filter(d -> d.getStage() == DealStage.CLOSED_WON)
                .map(Deal::getAmount)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        BigDecimal totalAllValue = deals.stream()
                .map(Deal::getAmount)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal averageDealValue = totalDeals > 0
                ? totalAllValue.divide(BigDecimal.valueOf(totalDeals), 2, RoundingMode.HALF_UP)
                : BigDecimal.ZERO;

        long highRiskDeals = deals.stream()
                .filter(d -> "ACTIVE".equals(d.getStatus())
                        && ("HIGH".equalsIgnoreCase(d.getRiskLevel()) || "CRITICAL".equalsIgnoreCase(d.getRiskLevel()) || d.getRiskScore() >= 65))
                .count();
        long stalledDeals = deals.stream().filter(DealService::isStalled).count();

        List<StageMetric> stageDistribution = Arrays.stream(DealStage.values())
                .map(stage -> {
                    List<Deal> stageDeals = deals.stream().filter(d -> d.getStage() == stage).toList();
                    BigDecimal val = stageDeals.stream().map(Deal::getAmount).reduce(BigDecimal.ZERO, BigDecimal::add);
                    return new StageMetric(stage.name(), stageDeals.size(), val);
                })
                .toList();

        List<MonthlyMetric> monthlyPerformance = computeMonthlyPerformance(deals);

        List<LabelCount> winLossDistribution = List.of(
                new LabelCount("Won", wonDeals),
                new LabelCount("Lost", lostDeals),
                new LabelCount("Active", activeDeals)
        );

        Map<String, Long> riskCounts = new LinkedHashMap<>();
        for (String lvl : List.of("LOW", "MEDIUM", "HIGH", "CRITICAL")) {
            riskCounts.put(lvl, 0L);
        }
        for (Deal d : deals) {
            String lvl = d.getRiskLevel() != null ? d.getRiskLevel().toUpperCase() : "LOW";
            riskCounts.merge(lvl, 1L, Long::sum);
        }
        List<LabelCount> riskDistribution = riskCounts.entrySet().stream()
                .map(e -> new LabelCount(e.getKey(), e.getValue()))
                .toList();

        List<LabelCount> objectionTrends = aggregateTokens(
                interactions.stream().map(Interaction::getExtractedObjections).toList()
        );

        List<String> competitorSources = new ArrayList<>();
        deals.stream().map(Deal::getCompetitors).forEach(competitorSources::add);
        interactions.stream().map(Interaction::getExtractedCompetitors).forEach(competitorSources::add);
        List<LabelCount> competitorMentions = aggregateTokens(competitorSources);

        LocalDate today = LocalDate.now(ZoneOffset.UTC);
        List<FollowUpItem> upcomingFollowUps = interactions.stream()
                .filter(i -> i.getFollowUpCommitment() != null && !i.getFollowUpCommitment().isBlank())
                .filter(i -> i.getFollowUpDate() == null || !i.getFollowUpDate().isBefore(today.minusDays(1)))
                .sorted(Comparator.comparing(i -> i.getFollowUpDate() != null ? i.getFollowUpDate() : today.plusYears(1)))
                .limit(8)
                .map(i -> new FollowUpItem(
                        i.getId(),
                        i.getDeal().getId(),
                        i.getDeal().getDealName(),
                        i.getCustomer().getName(),
                        i.getFollowUpCommitment(),
                        i.getFollowUpDate(),
                        i.getUser().getName()
                ))
                .toList();

        List<InteractionDtos.InteractionResponse> recentInteractions = interactions.stream()
                .limit(8)
                .map(InteractionService::toResponse)
                .toList();

        Set<UUID> visibleDealIds = deals.stream().map(Deal::getId).collect(java.util.stream.Collectors.toSet());
        List<RecommendationItem> recentRecommendations = recommendations.stream()
                .filter(r -> visibleDealIds.contains(r.getDeal().getId()))
                .limit(6)
                .map(r -> new RecommendationItem(
                        r.getId(),
                        r.getDeal().getId(),
                        r.getDeal().getDealName(),
                        r.getRecommendation(),
                        r.getReasoning(),
                        r.getPriority(),
                        r.getHistoricalEvidence(),
                        r.getCreatedAt()
                ))
                .toList();

        return new DashboardResponse(
                totalCustomers,
                totalDeals,
                activeDeals,
                negotiationDeals,
                wonDeals,
                lostDeals,
                winRate,
                totalPipelineValue,
                wonPipelineValue,
                averageDealValue,
                highRiskDeals,
                stalledDeals,
                stageDistribution,
                monthlyPerformance,
                winLossDistribution,
                riskDistribution,
                objectionTrends,
                competitorMentions,
                upcomingFollowUps,
                recentInteractions,
                recentRecommendations
        );
    }

    private List<MonthlyMetric> computeMonthlyPerformance(List<Deal> deals) {
        Map<String, List<Deal>> byMonth = new TreeMap<>();
        for (Deal deal : deals) {
            String month = deal.getCreatedAt() != null
                    ? MONTH_FORMAT.format(deal.getCreatedAt())
                    : MONTH_FORMAT.format(java.time.Instant.now());
            byMonth.computeIfAbsent(month, k -> new ArrayList<>()).add(deal);
        }

        return byMonth.entrySet().stream()
                .map(entry -> {
                    List<Deal> monthDeals = entry.getValue();
                    long won = monthDeals.stream().filter(d -> d.getStage() == DealStage.CLOSED_WON).count();
                    long lost = monthDeals.stream().filter(d -> d.getStage() == DealStage.CLOSED_LOST).count();
                    BigDecimal pipeline = monthDeals.stream().map(Deal::getAmount).reduce(BigDecimal.ZERO, BigDecimal::add);
                    BigDecimal wonVal = monthDeals.stream()
                            .filter(d -> d.getStage() == DealStage.CLOSED_WON)
                            .map(Deal::getAmount)
                            .reduce(BigDecimal.ZERO, BigDecimal::add);
                    return new MonthlyMetric(entry.getKey(), monthDeals.size(), won, lost, pipeline, wonVal);
                })
                .toList();
    }

    private List<LabelCount> aggregateTokens(List<String> rawStrings) {
        Map<String, Long> counts = new LinkedHashMap<>();
        for (String raw : rawStrings) {
            if (raw == null || raw.isBlank()) {
                continue;
            }
            for (String token : raw.split("[;,]")) {
                String cleaned = token.trim();
                if (!cleaned.isEmpty()) {
                    counts.merge(cleaned, 1L, Long::sum);
                }
            }
        }
        return counts.entrySet().stream()
                .sorted(Map.Entry.<String, Long>comparingByValue().reversed())
                .limit(10)
                .map(e -> new LabelCount(e.getKey(), e.getValue()))
                .toList();
    }
}
