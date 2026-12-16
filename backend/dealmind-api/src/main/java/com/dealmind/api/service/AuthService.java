package com.dealmind.api.service;

import com.dealmind.api.dto.AuthDtos.*;
import com.dealmind.api.entity.Company;
import com.dealmind.api.entity.Role;
import com.dealmind.api.entity.User;
import com.dealmind.api.exception.ConflictException;
import com.dealmind.api.exception.ResourceNotFoundException;
import com.dealmind.api.repository.CompanyRepository;
import com.dealmind.api.repository.UserRepository;
import com.dealmind.api.security.AuthenticatedUser;
import com.dealmind.api.security.JwtService;
import com.dealmind.api.security.SecurityUtils;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Service
public class AuthService {

    private final CompanyRepository companyRepository;
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuthenticationManager authenticationManager;
    private final JwtService jwtService;

    public AuthService(
            CompanyRepository companyRepository,
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            AuthenticationManager authenticationManager,
            JwtService jwtService
    ) {
        this.companyRepository = companyRepository;
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.authenticationManager = authenticationManager;
        this.jwtService = jwtService;
    }

    @Transactional
    public AuthResponse register(RegisterRequest request) {
        String normalizedEmail = request.email().trim().toLowerCase();
        if (userRepository.existsByEmailIgnoreCase(normalizedEmail)) {
            throw new ConflictException("An account with this email already exists");
        }

        Company company = new Company();
        company.setName(request.companyName().trim());
        company.setIndustry(request.industry() != null ? request.industry().trim() : null);
        company.setHindsightBankId("dealmind-" + UUID.randomUUID());
        company = companyRepository.save(company);

        User user = new User();
        user.setCompany(company);
        user.setName(request.name().trim());
        user.setEmail(normalizedEmail);
        user.setPassword(passwordEncoder.encode(request.password()));
        user.setRole(request.role() != null ? request.role() : Role.ADMIN);
        user = userRepository.save(user);

        return buildAuthResponse(user, company);
    }

    @Transactional(readOnly = true)
    public AuthResponse login(LoginRequest request) {
        String normalizedEmail = request.email().trim().toLowerCase();
        authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(normalizedEmail, request.password())
        );

        User user = userRepository.findByEmailIgnoreCase(normalizedEmail)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        return buildAuthResponse(user, user.getCompany());
    }

    @Transactional(readOnly = true)
    public UserResponse currentUserProfile() {
        AuthenticatedUser principal = SecurityUtils.currentUser();
        User user = userRepository.findById(principal.getUserId())
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        return toUserResponse(user, user.getCompany());
    }

    @Transactional(readOnly = true)
    public List<UserResponse> listCompanyUsers() {
        UUID companyId = SecurityUtils.currentUser().getCompanyId();
        return userRepository.findByCompanyIdOrderByCreatedAtAsc(companyId).stream()
                .map(user -> toUserResponse(user, user.getCompany()))
                .toList();
    }

    @Transactional
    public UserResponse createCompanyUser(CreateUserRequest request) {
        UUID companyId = SecurityUtils.currentUser().getCompanyId();
        String normalizedEmail = request.email().trim().toLowerCase();
        if (userRepository.existsByEmailIgnoreCase(normalizedEmail)) {
            throw new ConflictException("An account with this email already exists");
        }

        Company company = companyRepository.findById(companyId)
                .orElseThrow(() -> new ResourceNotFoundException("Company not found"));

        User user = new User();
        user.setCompany(company);
        user.setName(request.name().trim());
        user.setEmail(normalizedEmail);
        user.setPassword(passwordEncoder.encode(request.password()));
        user.setRole(request.role() != null ? request.role() : Role.SALES_REPRESENTATIVE);
        user = userRepository.save(user);

        return toUserResponse(user, company);
    }

    private AuthResponse buildAuthResponse(User user, Company company) {
        AuthenticatedUser principal = new AuthenticatedUser(
                user.getId(),
                company.getId(),
                user.getName(),
                user.getEmail(),
                user.getPassword(),
                user.getRole()
        );
        String token = jwtService.generateToken(principal);
        return new AuthResponse(
                token,
                "Bearer",
                jwtService.getExpirationMs(),
                toUserResponse(user, company)
        );
    }

    private static UserResponse toUserResponse(User user, Company company) {
        return new UserResponse(
                user.getId(),
                company.getId(),
                company.getName(),
                company.getHindsightBankId(),
                user.getName(),
                user.getEmail(),
                user.getRole()
        );
    }
}
