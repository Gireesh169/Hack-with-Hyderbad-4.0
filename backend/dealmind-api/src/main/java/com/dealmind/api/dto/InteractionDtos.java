package com.dealmind.api.dto;

import com.dealmind.api.entity.InteractionType;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

public final class InteractionDtos {

    private InteractionDtos() {
    }

    public record InteractionRequest(
            @NotNull(message = "Deal ID is required")
            UUID dealId,

            @NotNull(message = "Interaction type is required")
            InteractionType interactionType,

            @NotBlank(message = "Interaction notes are required")
            String notes,

            String followUpCommitment,

            LocalDate followUpDate,

            Instant interactionDate
    ) {
    }

    public record InteractionResponse(
            UUID id,
            UUID companyId,
            UUID dealId,
            String dealName,
            UUID customerId,
            String customerName,
            UUID userId,
            String userName,
            InteractionType interactionType,
            String notes,
            String followUpCommitment,
            LocalDate followUpDate,
            boolean aiAnalyzed,
            boolean hindsightRetained,
            String sentiment,
            String extractedObjections,
            String extractedBuyingSignals,
            String extractedCompetitors,
            Instant interactionDate,
            Instant createdAt
    ) {
    }
}
