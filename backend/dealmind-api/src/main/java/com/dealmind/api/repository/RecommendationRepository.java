package com.dealmind.api.repository;

import com.dealmind.api.entity.Recommendation;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface RecommendationRepository extends JpaRepository<Recommendation, UUID> {
    List<Recommendation> findByDealIdAndCompanyIdOrderByCreatedAtDesc(UUID dealId, UUID companyId);
    List<Recommendation> findByCompanyIdOrderByCreatedAtDesc(UUID companyId);
}
