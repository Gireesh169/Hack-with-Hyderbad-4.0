package com.dealmind.api.repository;

import com.dealmind.api.entity.Deal;
import com.dealmind.api.entity.DealStage;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface DealRepository extends JpaRepository<Deal, UUID> {

    List<Deal> findByCompanyIdOrderByCreatedAtDesc(UUID companyId);

    List<Deal> findByCompanyIdAndAssignedUserIdOrderByCreatedAtDesc(UUID companyId, UUID assignedUserId);

    List<Deal> findByCustomerIdAndCompanyIdOrderByCreatedAtDesc(UUID customerId, UUID companyId);

    Optional<Deal> findByIdAndCompanyId(UUID id, UUID companyId);

    @Query("""
            SELECT d FROM Deal d
            JOIN FETCH d.customer c
            JOIN FETCH d.assignedUser u
            WHERE d.company.id = :companyId
              AND (:assignedUserId IS NULL OR d.assignedUser.id = :assignedUserId)
              AND (:stage IS NULL OR d.stage = :stage)
              AND (:riskLevelUpper = '' OR UPPER(d.riskLevel) = :riskLevelUpper)
              AND (:searchPattern = '' OR LOWER(d.dealName) LIKE :searchPattern
                   OR LOWER(c.name) LIKE :searchPattern)
            ORDER BY d.createdAt DESC
            """)
    List<Deal> searchDeals(
            @Param("companyId") UUID companyId,
            @Param("assignedUserId") UUID assignedUserId,
            @Param("stage") DealStage stage,
            @Param("riskLevelUpper") String riskLevelUpper,
            @Param("searchPattern") String searchPattern
    );
}
