package com.dealmind.api.repository;

import com.dealmind.api.entity.Interaction;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface InteractionRepository extends JpaRepository<Interaction, UUID> {

    Optional<Interaction> findByIdAndCompanyId(UUID id, UUID companyId);

    List<Interaction> findByDealIdAndCompanyIdOrderByInteractionDateDesc(UUID dealId, UUID companyId);

    List<Interaction> findByCustomerIdAndCompanyIdOrderByInteractionDateDesc(UUID customerId, UUID companyId);

    @Query("""
            SELECT i FROM Interaction i
            JOIN FETCH i.deal d
            JOIN FETCH i.customer c
            JOIN FETCH i.user u
            WHERE i.company.id = :companyId
              AND (:dealId IS NULL OR d.id = :dealId)
              AND (:customerId IS NULL OR c.id = :customerId)
              AND (:assignedUserId IS NULL OR d.assignedUser.id = :assignedUserId)
            ORDER BY i.interactionDate DESC
            """)
    List<Interaction> findFiltered(
            @Param("companyId") UUID companyId,
            @Param("dealId") UUID dealId,
            @Param("customerId") UUID customerId,
            @Param("assignedUserId") UUID assignedUserId
    );
}
