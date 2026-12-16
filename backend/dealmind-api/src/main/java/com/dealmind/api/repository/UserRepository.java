package com.dealmind.api.repository;

import com.dealmind.api.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface UserRepository extends JpaRepository<User, UUID> {
    Optional<User> findByEmailIgnoreCase(String email);
    boolean existsByEmailIgnoreCase(String email);
    List<User> findByCompanyIdOrderByCreatedAtAsc(UUID companyId);
    Optional<User> findByIdAndCompanyId(UUID id, UUID companyId);
}
