package com.dealmind.api.service;

import com.dealmind.api.dto.CustomerDtos.*;
import com.dealmind.api.dto.DealDtos;
import com.dealmind.api.dto.InteractionDtos;
import com.dealmind.api.entity.Company;
import com.dealmind.api.entity.Customer;
import com.dealmind.api.entity.Deal;
import com.dealmind.api.exception.ConflictException;
import com.dealmind.api.exception.ResourceNotFoundException;
import com.dealmind.api.repository.CompanyRepository;
import com.dealmind.api.repository.CustomerRepository;
import com.dealmind.api.repository.DealRepository;
import com.dealmind.api.repository.InteractionRepository;
import com.dealmind.api.security.AuthenticatedUser;
import com.dealmind.api.security.SecurityUtils;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Service
public class CustomerService {

    private final CustomerRepository customerRepository;
    private final CompanyRepository companyRepository;
    private final DealRepository dealRepository;
    private final InteractionRepository interactionRepository;

    public CustomerService(
            CustomerRepository customerRepository,
            CompanyRepository companyRepository,
            DealRepository dealRepository,
            InteractionRepository interactionRepository
    ) {
        this.customerRepository = customerRepository;
        this.companyRepository = companyRepository;
        this.dealRepository = dealRepository;
        this.interactionRepository = interactionRepository;
    }

    @Transactional(readOnly = true)
    public List<CustomerResponse> listCustomers(String search, String industry) {
        UUID companyId = SecurityUtils.currentUser().getCompanyId();
        String searchPattern = (search == null || search.isBlank())
                ? ""
                : "%" + search.trim().toLowerCase() + "%";
        String industryLower = (industry == null || industry.isBlank())
                ? ""
                : industry.trim().toLowerCase();

        return customerRepository.searchCustomers(companyId, searchPattern, industryLower).stream()
                .map(CustomerService::toResponse)
                .toList();
    }

    @Transactional
    public CustomerResponse createCustomer(CustomerRequest request) {
        UUID companyId = SecurityUtils.currentUser().getCompanyId();
        Company company = companyRepository.findById(companyId)
                .orElseThrow(() -> new ResourceNotFoundException("Company not found"));

        Customer customer = new Customer();
        customer.setCompany(company);
        applyFields(customer, request);
        customer = customerRepository.save(customer);
        return toResponse(customer);
    }

    @Transactional(readOnly = true)
    public CustomerDetailResponse getCustomerDetail(UUID customerId) {
        AuthenticatedUser principal = SecurityUtils.currentUser();
        Customer customer = findCompanyCustomer(customerId, principal.getCompanyId());

        List<Deal> deals = dealRepository.findByCustomerIdAndCompanyIdOrderByCreatedAtDesc(customerId, principal.getCompanyId());
        if (!principal.isAdmin()) {
            deals = deals.stream()
                    .filter(d -> d.getAssignedUser().getId().equals(principal.getUserId()))
                    .toList();
        }

        List<DealDtos.DealSummary> dealSummaries = deals.stream()
                .map(DealService::toSummary)
                .toList();

        UUID assignedFilter = principal.isAdmin() ? null : principal.getUserId();
        List<InteractionDtos.InteractionResponse> interactions = interactionRepository
                .findFiltered(principal.getCompanyId(), null, customerId, assignedFilter)
                .stream()
                .map(InteractionService::toResponse)
                .toList();

        return new CustomerDetailResponse(toResponse(customer), dealSummaries, interactions);
    }

    @Transactional
    public CustomerResponse updateCustomer(UUID customerId, CustomerRequest request) {
        UUID companyId = SecurityUtils.currentUser().getCompanyId();
        Customer customer = findCompanyCustomer(customerId, companyId);
        applyFields(customer, request);
        customer = customerRepository.save(customer);
        return toResponse(customer);
    }

    @Transactional
    public void deleteCustomer(UUID customerId) {
        UUID companyId = SecurityUtils.currentUser().getCompanyId();
        Customer customer = findCompanyCustomer(customerId, companyId);
        List<Deal> deals = dealRepository.findByCustomerIdAndCompanyIdOrderByCreatedAtDesc(customerId, companyId);
        if (!deals.isEmpty()) {
            throw new ConflictException("Cannot delete customer while associated deals exist");
        }
        customerRepository.delete(customer);
    }

    public Customer findCompanyCustomer(UUID customerId, UUID companyId) {
        return customerRepository.findByIdAndCompanyId(customerId, companyId)
                .orElseThrow(() -> new ResourceNotFoundException("Customer not found"));
    }

    private static void applyFields(Customer customer, CustomerRequest request) {
        customer.setName(request.name().trim());
        customer.setCompanyName(trimOrNull(request.companyName()));
        customer.setEmail(trimOrNull(request.email()));
        customer.setIndustry(trimOrNull(request.industry()));
        customer.setContactNumber(trimOrNull(request.contactNumber()));
        customer.setStakeholderInfo(trimOrNull(request.stakeholderInfo()));
        customer.setPreferences(trimOrNull(request.preferences()));
    }

    private static String normalizeFilter(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        return value.trim();
    }

    private static String trimOrNull(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        return value.trim();
    }

    public static CustomerResponse toResponse(Customer customer) {
        return new CustomerResponse(
                customer.getId(),
                customer.getCompany().getId(),
                customer.getName(),
                customer.getCompanyName(),
                customer.getEmail(),
                customer.getIndustry(),
                customer.getContactNumber(),
                customer.getStakeholderInfo(),
                customer.getPreferences(),
                customer.getCreatedAt()
        );
    }
}
