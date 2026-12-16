package com.dealmind.api.service;

import com.dealmind.api.dto.AuthDtos;
import com.dealmind.api.entity.*;
import com.dealmind.api.repository.*;
import com.dealmind.api.security.AuthenticatedUser;
import com.dealmind.api.security.SecurityUtils;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.*;

@Service
public class DemoSeederService {

    private final CompanyRepository companyRepository;
    private final UserRepository userRepository;
    private final CustomerRepository customerRepository;
    private final DealRepository dealRepository;
    private final InteractionRepository interactionRepository;
    private final DealOutcomeRepository dealOutcomeRepository;
    private final AiServiceClient aiServiceClient;
    private final AuthService authService;

    public DemoSeederService(
            CompanyRepository companyRepository,
            UserRepository userRepository,
            CustomerRepository customerRepository,
            DealRepository dealRepository,
            InteractionRepository interactionRepository,
            DealOutcomeRepository dealOutcomeRepository,
            AiServiceClient aiServiceClient,
            AuthService authService
    ) {
        this.companyRepository = companyRepository;
        this.userRepository = userRepository;
        this.customerRepository = customerRepository;
        this.dealRepository = dealRepository;
        this.interactionRepository = interactionRepository;
        this.dealOutcomeRepository = dealOutcomeRepository;
        this.aiServiceClient = aiServiceClient;
        this.authService = authService;
    }

    @Transactional
    public Map<String, Object> seedDemoDataForCurrentCompany() {
        AuthenticatedUser principal = SecurityUtils.currentUser();
        Company company = companyRepository.findById(principal.getCompanyId())
                .orElseThrow();
        User owner = userRepository.findById(principal.getUserId())
                .orElseThrow();

        long existingCustomers = customerRepository.countByCompanyId(company.getId());
        if (existingCustomers >= 5) {
            return Map.of(
                    "seeded", false,
                    "message", "Demo dataset already present in this workspace",
                    "customersCount", existingCustomers,
                    "isDemo", true
            );
        }

        // 5 fictional customers across 3 fictional enterprise verticals
        Customer abc = saveCustomer(company, "ABC Technologies", "ABC Technologies Inc.", "cto@abctech-demo.io", "FinTech", "+1-555-0101", "CTO & VP Engineering", "Values dedicated onboarding & SLA guarantees");
        Customer meridian = saveCustomer(company, "Meridian Health Systems", "Meridian Health Corp", "procurement@meridian-demo.io", "Healthcare", "+1-555-0102", "Chief Medical Officer, IT Security Lead", "Requires HIPAA compliance walkthrough");
        Customer vanguard = saveCustomer(company, "Vanguard Logistics", "Vanguard Global Logistics", "ops@vanguard-demo.io", "Supply Chain", "+1-555-0103", "VP Operations", "Price-sensitive; evaluates 3-year TCO");
        Customer novatech = saveCustomer(company, "NovaTech Retail", "NovaTech Commerce Ltd", "digital@novatech-demo.io", "E-Commerce", "+1-555-0104", "Head of Growth", "Fast time-to-value and API flexibility");
        Customer apex = saveCustomer(company, "Apex Manufacturing", "Apex Industrial Group", "it@apex-demo.io", "Manufacturing", "+1-555-0105", "Plant Systems Director", "Needs ERP integration proof");

        Instant now = Instant.now();

        // 6+ realistic deals including WON, LOST, and active NEGOTIATION
        Deal wonDeal1 = saveDeal(company, abc, owner, "[Demo] ABC Core Risk Platform", new BigDecimal("145000.00"), DealStage.CLOSED_WON, 100, "Competitor X", "Enterprise risk & compliance deployment", LocalDate.now().minusDays(18), 15, "LOW", now.minus(18, ChronoUnit.DAYS));
        Deal lostDeal = saveDeal(company, vanguard, owner, "[Demo] Vanguard Fleet Analytics", new BigDecimal("92000.00"), DealStage.CLOSED_LOST, 0, "Competitor Y", "Fleet telemetry & optimization suite", LocalDate.now().minusDays(10), 82, "HIGH", now.minus(12, ChronoUnit.DAYS));
        Deal negDeal = saveDeal(company, abc, owner, "[Demo] ABC Global Expansion Rollout", new BigDecimal("185000.00"), DealStage.NEGOTIATION, 75, "Competitor X", "Phase 2 multi-region expansion — active demo scenario", LocalDate.now().plusDays(14), 68, "HIGH", now.minus(2, ChronoUnit.DAYS));
        Deal propDeal = saveDeal(company, meridian, owner, "[Demo] Meridian Clinical Data Hub", new BigDecimal("210000.00"), DealStage.PROPOSAL, 55, "LegacyVendor Z", "Hospital network analytics hub", LocalDate.now().plusDays(28), 45, "MEDIUM", now.minus(5, ChronoUnit.DAYS));
        Deal qualDeal = saveDeal(company, novatech, owner, "[Demo] NovaTech Omnichannel Sync", new BigDecimal("68000.00"), DealStage.QUALIFICATION, 35, "Competitor X", "Real-time inventory intelligence", LocalDate.now().plusDays(35), 30, "LOW", now.minus(4, ChronoUnit.DAYS));
        Deal stalledDeal = saveDeal(company, apex, owner, "[Demo] Apex Smart Factory Pilot", new BigDecimal("115000.00"), DealStage.PROPOSAL, 55, "Competitor Y", "Predictive maintenance rollout", LocalDate.now().plusDays(7), 78, "HIGH", now.minus(19, ChronoUnit.DAYS));

        int retainedCount = 0;
        // Historical interactions + verified outcomes
        retainedCount += logAndRetain(company, wonDeal1, owner, InteractionType.MEETING,
                "ABC Technologies initially pushed back saying implementation pricing is too high compared to Competitor X.",
                "Prepare 12-month ROI breakdown", LocalDate.now().minusDays(32), "concerned", "Implementation pricing is too high", "ROI breakdown requested", "Competitor X", now.minus(32, ChronoUnit.DAYS));
        retainedCount += logAndRetain(company, wonDeal1, owner, InteractionType.DEMO,
                "Customer clarified that guided implementation support and fast onboarding matter more than a flat discount.",
                "Include dedicated onboarding engineer in proposal", LocalDate.now().minusDays(24), "positive", "Onboarding timeline risk", "Guided onboarding preferred over discount", "Competitor X", now.minus(24, ChronoUnit.DAYS));
        retainedCount += retainDemoOutcome(company, wonDeal1, "CLOSED_WON",
                "Delivered 12-month ROI model plus guided 30-day onboarding support instead of discounting license price.",
                "Customer signed full enterprise contract after technical onboarding walkthrough.");

        retainedCount += logAndRetain(company, lostDeal, owner, InteractionType.CALL,
                "Vanguard Logistics requested a 25% discount; we offered a 15% discount without addressing ERP integration effort.",
                "Follow up with revised quote", LocalDate.now().minusDays(20), "negative", "High implementation effort; Discount insufficient", "None", "Competitor Y", now.minus(20, ChronoUnit.DAYS));
        retainedCount += retainDemoOutcome(company, lostDeal, "CLOSED_LOST",
                "Offered blanket 15% discount without technical onboarding or integration architecture proof.",
                "Discounting alone failed to resolve integration concerns; customer chose Competitor Y.");

        retainedCount += logAndRetain(company, negDeal, owner, InteractionType.MEETING,
                "ABC Global Expansion team mentioned pricing looks steep for Phase 2 and Competitor X offered a lower upfront quote.",
                "Present Phase 1 ROI metrics and onboarding roadmap", LocalDate.now().plusDays(3), "concerned", "Phase 2 pricing looks steep", "Multi-region rollout timeline requested", "Competitor X", now.minus(2, ChronoUnit.DAYS));
        retainedCount += logAndRetain(company, propDeal, owner, InteractionType.EMAIL,
                "Meridian IT Security requested SOC2 & HIPAA audit packet before executive sign-off.",
                "Send compliance dossier to IT Security Lead", LocalDate.now().plusDays(2), "neutral", "HIPAA security review pending", "Executive sponsor engaged", "LegacyVendor Z", now.minus(5, ChronoUnit.DAYS));
        retainedCount += logAndRetain(company, qualDeal, owner, InteractionType.CALL,
                "NovaTech Growth team loved real-time webhook latency and wants a sandbox pilot next Tuesday.",
                "Provision sandbox credentials", LocalDate.now().plusDays(4), "positive", "None", "Sandbox pilot requested", "Competitor X", now.minus(4, ChronoUnit.DAYS));
        retainedCount += logAndRetain(company, stalledDeal, owner, InteractionType.EMAIL,
                "Apex Plant Director postponed technical review twice due to ERP team bandwidth.",
                "Re-engage Plant Systems Director", LocalDate.now().plusDays(1), "concerned", "Internal IT bandwidth shortage", "None", "Competitor Y", now.minus(19, ChronoUnit.DAYS));

        return Map.of(
                "seeded", true,
                "isDemo", true,
                "customersCreated", 5,
                "dealsCreated", 6,
                "interactionsCreated", 6,
                "outcomesRecorded", 2,
                "hindsightItemsRetained", retainedCount,
                "message", "Seeded 5 demo customers, 6 deals (won, lost, active negotiation, stalled), interactions, and Hindsight memories."
        );
    }

    @Transactional
    public Map<String, Object> bootstrapFictionalCompaniesAndLoginDemo() {
        String demoEmail = "alex.mercer@vanguard-demo.ai";
        if (!userRepository.existsByEmailIgnoreCase(demoEmail)) {
            // Create 3 fictional companies as part of the hackathon demo showcase
            ensureCompany("NovaTech Ventures", "SaaS & AI");
            ensureCompany("Apex Revenue Cloud", "FinTech");
            AuthDtos.AuthResponse primary = authService.register(new AuthDtos.RegisterRequest(
                    "Alex Mercer",
                    demoEmail,
                    "DealMindDemo2026!",
                    "Vanguard Deal Intelligence",
                    "Enterprise SaaS",
                    Role.ADMIN
            ));
            // Seed primary company data + Hindsight memories
            Company company = companyRepository.findById(primary.user().companyId()).orElseThrow();
            User user = userRepository.findById(primary.user().id()).orElseThrow();
            seedForCompanyEntities(company, user);
            return Map.of(
                    "auth", primary,
                    "fictionalCompaniesCreated", List.of("Vanguard Deal Intelligence", "NovaTech Ventures", "Apex Revenue Cloud"),
                    "isDemo", true
            );
        } else {
            AuthDtos.AuthResponse auth = authService.login(new AuthDtos.LoginRequest(demoEmail, "DealMindDemo2026!"));
            return Map.of(
                    "auth", auth,
                    "fictionalCompanies", List.of("Vanguard Deal Intelligence", "NovaTech Ventures", "Apex Revenue Cloud"),
                    "isDemo", true
            );
        }
    }

    private void seedForCompanyEntities(Company company, User owner) {
        if (customerRepository.countByCompanyId(company.getId()) > 0) {
            return;
        }
        Customer abc = saveCustomer(company, "ABC Technologies", "ABC Technologies Inc.", "cto@abctech-demo.io", "FinTech", "+1-555-0101", "CTO & VP Engineering", "Values dedicated onboarding & SLA guarantees");
        Customer meridian = saveCustomer(company, "Meridian Health Systems", "Meridian Health Corp", "procurement@meridian-demo.io", "Healthcare", "+1-555-0102", "Chief Medical Officer, IT Security Lead", "Requires HIPAA compliance walkthrough");
        Customer vanguard = saveCustomer(company, "Vanguard Logistics", "Vanguard Global Logistics", "ops@vanguard-demo.io", "Supply Chain", "+1-555-0103", "VP Operations", "Price-sensitive; evaluates 3-year TCO");
        Customer novatech = saveCustomer(company, "NovaTech Retail", "NovaTech Commerce Ltd", "digital@novatech-demo.io", "E-Commerce", "+1-555-0104", "Head of Growth", "Fast time-to-value and API flexibility");
        Customer apex = saveCustomer(company, "Apex Manufacturing", "Apex Industrial Group", "it@apex-demo.io", "Manufacturing", "+1-555-0105", "Plant Systems Director", "Needs ERP integration proof");

        Instant now = Instant.now();
        Deal wonDeal1 = saveDeal(company, abc, owner, "[Demo] ABC Core Risk Platform", new BigDecimal("145000.00"), DealStage.CLOSED_WON, 100, "Competitor X", "Enterprise risk & compliance deployment", LocalDate.now().minusDays(18), 15, "LOW", now.minus(18, ChronoUnit.DAYS));
        Deal lostDeal = saveDeal(company, vanguard, owner, "[Demo] Vanguard Fleet Analytics", new BigDecimal("92000.00"), DealStage.CLOSED_LOST, 0, "Competitor Y", "Fleet telemetry & optimization suite", LocalDate.now().minusDays(10), 82, "HIGH", now.minus(12, ChronoUnit.DAYS));
        Deal negDeal = saveDeal(company, abc, owner, "[Demo] ABC Global Expansion Rollout", new BigDecimal("185000.00"), DealStage.NEGOTIATION, 75, "Competitor X", "Phase 2 multi-region expansion — active demo scenario", LocalDate.now().plusDays(14), 68, "HIGH", now.minus(2, ChronoUnit.DAYS));
        Deal propDeal = saveDeal(company, meridian, owner, "[Demo] Meridian Clinical Data Hub", new BigDecimal("210000.00"), DealStage.PROPOSAL, 55, "LegacyVendor Z", "Hospital network analytics hub", LocalDate.now().plusDays(28), 45, "MEDIUM", now.minus(5, ChronoUnit.DAYS));
        Deal qualDeal = saveDeal(company, novatech, owner, "[Demo] NovaTech Omnichannel Sync", new BigDecimal("68000.00"), DealStage.QUALIFICATION, 35, "Competitor X", "Real-time inventory intelligence", LocalDate.now().plusDays(35), 30, "LOW", now.minus(4, ChronoUnit.DAYS));
        Deal stalledDeal = saveDeal(company, apex, owner, "[Demo] Apex Smart Factory Pilot", new BigDecimal("115000.00"), DealStage.PROPOSAL, 55, "Competitor Y", "Predictive maintenance rollout", LocalDate.now().plusDays(7), 78, "HIGH", now.minus(19, ChronoUnit.DAYS));

        logAndRetain(company, wonDeal1, owner, InteractionType.MEETING,
                "ABC Technologies initially pushed back saying implementation pricing is too high compared to Competitor X.",
                "Prepare 12-month ROI breakdown", LocalDate.now().minusDays(32), "concerned", "Implementation pricing is too high", "ROI breakdown requested", "Competitor X", now.minus(32, ChronoUnit.DAYS));
        logAndRetain(company, wonDeal1, owner, InteractionType.DEMO,
                "Customer clarified that guided implementation support and fast onboarding matter more than a flat discount.",
                "Include dedicated onboarding engineer in proposal", LocalDate.now().minusDays(24), "positive", "Onboarding timeline risk", "Guided onboarding preferred over discount", "Competitor X", now.minus(24, ChronoUnit.DAYS));
        retainDemoOutcome(company, wonDeal1, "CLOSED_WON",
                "Delivered 12-month ROI model plus guided 30-day onboarding support instead of discounting license price.",
                "Customer signed full enterprise contract after technical onboarding walkthrough.");
        logAndRetain(company, lostDeal, owner, InteractionType.CALL,
                "Vanguard Logistics requested a 25% discount; we offered a 15% discount without addressing ERP integration effort.",
                "Follow up with revised quote", LocalDate.now().minusDays(20), "negative", "High implementation effort; Discount insufficient", "None", "Competitor Y", now.minus(20, ChronoUnit.DAYS));
        retainDemoOutcome(company, lostDeal, "CLOSED_LOST",
                "Offered blanket 15% discount without technical onboarding or integration architecture proof.",
                "Discounting alone failed to resolve integration concerns; customer chose Competitor Y.");
        logAndRetain(company, negDeal, owner, InteractionType.MEETING,
                "ABC Global Expansion team mentioned pricing looks steep for Phase 2 and Competitor X offered a lower upfront quote.",
                "Present Phase 1 ROI metrics and onboarding roadmap", LocalDate.now().plusDays(3), "concerned", "Phase 2 pricing looks steep", "Multi-region rollout timeline requested", "Competitor X", now.minus(2, ChronoUnit.DAYS));
        logAndRetain(company, propDeal, owner, InteractionType.EMAIL,
                "Meridian IT Security requested SOC2 & HIPAA audit packet before executive sign-off.",
                "Send compliance dossier to IT Security Lead", LocalDate.now().plusDays(2), "neutral", "HIPAA security review pending", "Executive sponsor engaged", "LegacyVendor Z", now.minus(5, ChronoUnit.DAYS));
        logAndRetain(company, qualDeal, owner, InteractionType.CALL,
                "NovaTech Growth team loved real-time webhook latency and wants a sandbox pilot next Tuesday.",
                "Provision sandbox credentials", LocalDate.now().plusDays(4), "positive", "None", "Sandbox pilot requested", "Competitor X", now.minus(4, ChronoUnit.DAYS));
        logAndRetain(company, stalledDeal, owner, InteractionType.EMAIL,
                "Apex Plant Director postponed technical review twice due to ERP team bandwidth.",
                "Re-engage Plant Systems Director", LocalDate.now().plusDays(1), "concerned", "Internal IT bandwidth shortage", "None", "Competitor Y", now.minus(19, ChronoUnit.DAYS));
    }

    private void ensureCompany(String name, String industry) {
        Company c = new Company();
        c.setName(name);
        c.setIndustry(industry);
        c.setHindsightBankId("dealmind-" + UUID.randomUUID());
        companyRepository.save(c);
    }

    private Customer saveCustomer(Company company, String name, String companyName, String email, String industry, String phone, String stakeholders, String prefs) {
        Customer c = new Customer();
        c.setCompany(company);
        c.setName(name);
        c.setCompanyName(companyName);
        c.setEmail(email);
        c.setIndustry(industry);
        c.setContactNumber(phone);
        c.setStakeholderInfo(stakeholders);
        c.setPreferences(prefs);
        return customerRepository.save(c);
    }

    private Deal saveDeal(Company company, Customer customer, User owner, String name, BigDecimal amount, DealStage stage, int probability, String competitors, String desc, LocalDate closeDate, int riskScore, String riskLevel, Instant lastInteraction) {
        Deal d = new Deal();
        d.setCompany(company);
        d.setCustomer(customer);
        d.setAssignedUser(owner);
        d.setDealName(name);
        d.setAmount(amount);
        d.setCurrency("USD");
        d.setStage(stage);
        d.setStatus(Deal.resolveStatusForStage(stage));
        d.setProbability(probability);
        d.setCompetitors(competitors);
        d.setDescription(desc);
        d.setExpectedCloseDate(closeDate);
        d.setRiskScore(riskScore);
        d.setRiskLevel(riskLevel);
        d.setLastInteractionAt(lastInteraction);
        return dealRepository.save(d);
    }

    private int logAndRetain(Company company, Deal deal, User user, InteractionType type, String notes, String commitment, LocalDate followUpDate, String sentiment, String objections, String signals, String competitors, Instant date) {
        Interaction i = new Interaction();
        i.setCompany(company);
        i.setDeal(deal);
        i.setCustomer(deal.getCustomer());
        i.setUser(user);
        i.setInteractionType(type);
        i.setNotes(notes);
        i.setFollowUpCommitment(commitment);
        i.setFollowUpDate(followUpDate);
        i.setSentiment(sentiment);
        i.setExtractedObjections(objections);
        i.setExtractedBuyingSignals(signals);
        i.setExtractedCompetitors(competitors);
        i.setAiAnalyzed(true);
        i.setHindsightRetained(false);
        i.setInteractionDate(date);
        i = interactionRepository.save(i);

        Map<String, Object> retainPayload = new LinkedHashMap<>();
        retainPayload.put("bank_id", company.getHindsightBankId());
        retainPayload.put("company_id", company.getId().toString());
        retainPayload.put("customer_id", deal.getCustomer().getId().toString());
        retainPayload.put("customer_name", deal.getCustomer().getName());
        retainPayload.put("deal_id", deal.getId().toString());
        retainPayload.put("deal_name", deal.getDealName());
        retainPayload.put("interaction_id", i.getId().toString());
        retainPayload.put("content", type.name() + " with " + deal.getCustomer().getName() + ": " + notes + " | Objections: " + objections + " | Signals: " + signals);
        retainPayload.put("memory_category", "interaction");
        retainPayload.put("source", "demo_seed");
        retainPayload.put("timestamp", date.toString());

        var res = aiServiceClient.postSafely("/api/ai/retain", retainPayload);
        if (res.isPresent() && Boolean.TRUE.equals(res.get().get("success"))) {
            i.setHindsightRetained(true);
            interactionRepository.save(i);
            return 1;
        }
        return 0;
    }

    private int retainDemoOutcome(Company company, Deal deal, String outcomeStr, String strategyUsed, String feedback) {
        DealOutcome outcome = new DealOutcome();
        outcome.setCompany(company);
        outcome.setDeal(deal);
        outcome.setOutcome(outcomeStr);
        outcome.setStrategyUsed(strategyUsed);
        outcome.setFeedback(feedback);
        outcome.setHindsightRetained(false);
        outcome = dealOutcomeRepository.save(outcome);

        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("bank_id", company.getHindsightBankId());
        payload.put("company_id", company.getId().toString());
        payload.put("customer_id", deal.getCustomer().getId().toString());
        payload.put("customer_name", deal.getCustomer().getName());
        payload.put("deal_id", deal.getId().toString());
        payload.put("deal_name", deal.getDealName());
        payload.put("outcome_id", outcome.getId().toString());
        payload.put("outcome", outcomeStr);
        payload.put("strategy_used", strategyUsed);
        payload.put("feedback", feedback);

        var res = aiServiceClient.postSafely("/api/ai/retain-outcome", payload);
        if (res.isPresent() && Boolean.TRUE.equals(res.get().get("success"))) {
            outcome.setHindsightRetained(true);
            dealOutcomeRepository.save(outcome);
            return 1;
        }
        return 0;
    }
}
