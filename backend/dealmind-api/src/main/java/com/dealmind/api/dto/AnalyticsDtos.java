package com.dealmind.api.dto;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public final class AnalyticsDtos {

    private AnalyticsDtos() {
    }

    public record StageMetric(
            String stage,
            long count,
            BigDecimal totalValue
    ) {
    }

    public record MonthlyMetric(
            String month,
            long totalDeals,
            long wonDeals,
            long lostDeals,
            BigDecimal pipelineValue,
            BigDecimal wonValue
    ) {
    }

    public record LabelCount(
            String label,
            long count
    ) {
    }

    public record FollowUpItem(
            UUID interactionId,
            UUID dealId,
            String dealName,
            String customerName,
            String commitment,
            LocalDate followUpDate,
            String ownerName
    ) {
    }

    public record RecommendationItem(
            UUID id,
            UUID dealId,
            String dealName,
            String recommendation,
            String reasoning,
            String priority,
            String historicalEvidence,
            Instant createdAt
    ) {
    }

    public record DashboardResponse(
            long totalCustomers,
            long totalDeals,
            long activeDeals,
            long negotiationDeals,
            long wonDeals,
            long lostDeals,
            double winRate,
            BigDecimal totalPipelineValue,
            BigDecimal wonPipelineValue,
            BigDecimal averageDealValue,
            long highRiskDeals,
            long stalledDeals,
            List<StageMetric> stageDistribution,
            List<MonthlyMetric> monthlyPerformance,
            List<LabelCount> winLossDistribution,
            List<LabelCount> riskDistribution,
            List<LabelCount> objectionTrends,
            List<LabelCount> competitorMentions,
            List<FollowUpItem> upcomingFollowUps,
            List<InteractionDtos.InteractionResponse> recentInteractions,
            List<RecommendationItem> recentRecommendations
    ) {
    }
}
