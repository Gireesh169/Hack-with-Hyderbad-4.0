package com.dealmind.api.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public final class CustomerDtos {

    private CustomerDtos() {
    }

    public record CustomerRequest(
            @NotBlank(message = "Customer name is required")
            @Size(max = 150)
            String name,

            @Size(max = 150)
            String companyName,

            @Email(message = "Must be a valid email address")
            @Size(max = 180)
            String email,

            @Size(max = 100)
            String industry,

            @Size(max = 50)
            String contactNumber,

            String stakeholderInfo,

            String preferences
    ) {
    }

    public record CustomerResponse(
            UUID id,
            UUID companyId,
            String name,
            String companyName,
            String email,
            String industry,
            String contactNumber,
            String stakeholderInfo,
            String preferences,
            Instant createdAt
    ) {
    }

    public record CustomerDetailResponse(
            CustomerResponse customer,
            List<DealDtos.DealSummary> deals,
            List<InteractionDtos.InteractionResponse> interactions
    ) {
    }
}
