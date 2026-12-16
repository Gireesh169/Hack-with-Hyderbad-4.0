package com.dealmind.api.entity;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "companies", indexes = {
        @Index(name = "idx_companies_hindsight_bank", columnList = "hindsight_bank_id", unique = true)
})
public class Company {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false, length = 150)
    private String name;

    @Column(length = 100)
    private String industry;

    @Column(name = "hindsight_bank_id", nullable = false, unique = true, length = 120)
    private String hindsightBankId;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @PrePersist
    void onCreate() {
        if (this.createdAt == null) {
            this.createdAt = Instant.now();
        }
        if (this.hindsightBankId == null || this.hindsightBankId.isBlank()) {
            this.hindsightBankId = "dealmind-company-" + UUID.randomUUID();
        }
    }

    public UUID getId() {
        return id;
    }

    public void setId(UUID id) {
        this.id = id;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public String getIndustry() {
        return industry;
    }

    public void setIndustry(String industry) {
        this.industry = industry;
    }

    public String getHindsightBankId() {
        return hindsightBankId;
    }

    public void setHindsightBankId(String hindsightBankId) {
        this.hindsightBankId = hindsightBankId;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(Instant createdAt) {
        this.createdAt = createdAt;
    }
}
