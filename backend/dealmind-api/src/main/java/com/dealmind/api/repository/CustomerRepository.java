package com.dealmind.api.repository;

import com.dealmind.api.entity.Customer;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface CustomerRepository extends JpaRepository<Customer, UUID> {

    List<Customer> findByCompanyIdOrderByCreatedAtDesc(UUID companyId);

    Optional<Customer> findByIdAndCompanyId(UUID id, UUID companyId);

    @Query("""
            SELECT c FROM Customer c
            WHERE c.company.id = :companyId
              AND (:searchPattern = '' OR LOWER(c.name) LIKE :searchPattern
                   OR LOWER(COALESCE(c.companyName, '')) LIKE :searchPattern
                   OR LOWER(COALESCE(c.email, '')) LIKE :searchPattern)
              AND (:industryLower = '' OR LOWER(COALESCE(c.industry, '')) = :industryLower)
            ORDER BY c.createdAt DESC
            """)
    List<Customer> searchCustomers(
            @Param("companyId") UUID companyId,
            @Param("searchPattern") String searchPattern,
            @Param("industryLower") String industryLower
    );

    long countByCompanyId(UUID companyId);
}
