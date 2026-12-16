package com.dealmind.api.repository;

import com.dealmind.api.entity.DealOutcome;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface DealOutcomeRepository extends JpaRepository<DealOutcome, UUID> {
    List<DealOutcome> findByDealIdAndCompanyIdOrderByCreatedAtDesc(UUID dealId, UUID companyId);
    List<DealOutcome> findByCompanyIdOrderByCreatedAtDesc(UUID companyId);
}
