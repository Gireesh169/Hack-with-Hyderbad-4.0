package com.dealmind.api.entity;

import jakarta.persistence.*;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "interactions", indexes = {
        @Index(name = "idx_interactions_company_id", columnList = "company_id"),
        @Index(name = "idx_interactions_deal_id", columnList = "deal_id"),
        @Index(name = "idx_interactions_customer_id", columnList = "customer_id"),
        @Index(name = "idx_interactions_user_id", columnList = "user_id")
})
public class Interaction {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "company_id", nullable = false)
    private Company company;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "deal_id", nullable = false)
    private Deal deal;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "customer_id", nullable = false)
    private Customer customer;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Enumerated(EnumType.STRING)
    @Column(name = "interaction_type", nullable = false, length = 30)
    private InteractionType interactionType;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String notes;

    @Column(name = "follow_up_commitment", columnDefinition = "TEXT")
    private String followUpCommitment;

    @Column(name = "follow_up_date")
    private LocalDate followUpDate;

    @Column(name = "ai_analyzed", nullable = false)
    private boolean aiAnalyzed = false;

    @Column(name = "hindsight_retained", nullable = false)
    private boolean hindsightRetained = false;

    @Column(length = 40)
    private String sentiment;

    @Column(name = "extracted_objections", columnDefinition = "TEXT")
    private String extractedObjections;

    @Column(name = "extracted_buying_signals", columnDefinition = "TEXT")
    private String extractedBuyingSignals;

    @Column(name = "extracted_competitors", columnDefinition = "TEXT")
    private String extractedCompetitors;

    @Column(name = "interaction_date", nullable = false)
    private Instant interactionDate;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @PrePersist
    void onCreate() {
        Instant now = Instant.now();
        if (this.createdAt == null) {
            this.createdAt = now;
        }
        if (this.interactionDate == null) {
            this.interactionDate = now;
        }
    }

    public UUID getId() {
        return id;
    }

    public void setId(UUID id) {
        this.id = id;
    }

    public Company getCompany() {
        return company;
    }

    public void setCompany(Company company) {
        this.company = company;
    }

    public Deal getDeal() {
        return deal;
    }

    public void setDeal(Deal deal) {
        this.deal = deal;
    }

    public Customer getCustomer() {
        return customer;
    }

    public void setCustomer(Customer customer) {
        this.customer = customer;
    }

    public User getUser() {
        return user;
    }

    public void setUser(User user) {
        this.user = user;
    }

    public InteractionType getInteractionType() {
        return interactionType;
    }

    public void setInteractionType(InteractionType interactionType) {
        this.interactionType = interactionType;
    }

    public String getNotes() {
        return notes;
    }

    public void setNotes(String notes) {
        this.notes = notes;
    }

    public String getFollowUpCommitment() {
        return followUpCommitment;
    }

    public void setFollowUpCommitment(String followUpCommitment) {
        this.followUpCommitment = followUpCommitment;
    }

    public LocalDate getFollowUpDate() {
        return followUpDate;
    }

    public void setFollowUpDate(LocalDate followUpDate) {
        this.followUpDate = followUpDate;
    }

    public boolean isAiAnalyzed() {
        return aiAnalyzed;
    }

    public void setAiAnalyzed(boolean aiAnalyzed) {
        this.aiAnalyzed = aiAnalyzed;
    }

    public boolean isHindsightRetained() {
        return hindsightRetained;
    }

    public void setHindsightRetained(boolean hindsightRetained) {
        this.hindsightRetained = hindsightRetained;
    }

    public String getSentiment() {
        return sentiment;
    }

    public void setSentiment(String sentiment) {
        this.sentiment = sentiment;
    }

    public String getExtractedObjections() {
        return extractedObjections;
    }

    public void setExtractedObjections(String extractedObjections) {
        this.extractedObjections = extractedObjections;
    }

    public String getExtractedBuyingSignals() {
        return extractedBuyingSignals;
    }

    public void setExtractedBuyingSignals(String extractedBuyingSignals) {
        this.extractedBuyingSignals = extractedBuyingSignals;
    }

    public String getExtractedCompetitors() {
        return extractedCompetitors;
    }

    public void setExtractedCompetitors(String extractedCompetitors) {
        this.extractedCompetitors = extractedCompetitors;
    }

    public Instant getInteractionDate() {
        return interactionDate;
    }

    public void setInteractionDate(Instant interactionDate) {
        this.interactionDate = interactionDate;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(Instant createdAt) {
        this.createdAt = createdAt;
    }
}
