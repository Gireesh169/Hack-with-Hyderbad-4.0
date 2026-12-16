package com.dealmind.api.dto;

import com.dealmind.api.entity.DealStage;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public final class DealDtos {

    private DealDtos() {
    }

    public record DealRequest(
            @NotNull(message = "Customer ID is required")
            UUID customerId,

            UUID assignedUserId,

            @NotBlank(message = "Deal name is required")
            @Size(max = 180)
            String dealName,

            @NotNull(message = "Deal amount is required")
            @DecimalMin(value = "0.0", inclusive = true, message = "Amount must be non-negative")
            BigDecimal amount,

            @Size(max = 10)
            String currency,

            DealStage stage,

            @Min(0)
            @Max(100)
            Integer probability,

            String competitors,

            String description,

            LocalDate expectedCloseDate,

            @Min(0)
            @Max(100)
            Integer riskScore,

            String riskLevel
    ) {
    }

    public record DealStageUpdateRequest(
            @NotNull(message = "Deal stage is required")
            DealStage stage
    ) {
    }

    public record DealOutcomeRequest(
            @NotBlank(message = "Outcome is required (CLOSED_WON or CLOSED_LOST)")
            String outcome,

            String strategyUsed,

            String feedback
    ) {
    }

    public record DealOutcomeResponse(
            UUID id,
            UUID dealId,
            String outcome,
            String strategyUsed,
            String feedback,
            boolean hindsightRetained,
            Instant createdAt
    ) {
    }

    public record DealSummary(
            UUID id,
            String dealName,
            BigDecimal amount,
            String currency,
            DealStage stage,
            String status,
            Integer probability,
            String riskLevel,
            Integer riskScore,
            LocalDate expectedCloseDate,
            Instant lastInteractionAt,
            boolean stalled
    ) {
    }

    public record DealResponse(
            UUID id,
            UUID companyId,
            UUID customerId,
            String customerName,
            UUID assignedUserId,
            String assignedUserName,
            String dealName,
            BigDecimal amount,
            String currency,
            DealStage stage,
            String status,
            Integer probability,
            String competitors,
            String description,
            LocalDate expectedCloseDate,
            Integer riskScore,
            String riskLevel,
            Instant lastInteractionAt,
            boolean stalled,
            Instant createdAt
    ) {
    }

    public record TimelineEvent(
            UUID id,
            String eventType,
            String title,
            String description,
            String actorName,
            String metadataSummary,
            Instant timestamp
    ) {
    }

    public record DealTimelineResponse(
            DealResponse deal,
            List<TimelineEvent> events,
            List<DealOutcomeResponse> outcomes
    ) {
    }
}
