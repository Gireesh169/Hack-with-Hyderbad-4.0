package com.dealmind.api;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class CrmWorkflowTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    private String registerAndGetToken(String name, String email, String companyName) throws Exception {
        String body = """
                {
                  "name": "%s",
                  "email": "%s",
                  "password": "password123",
                  "companyName": "%s",
                  "industry": "Enterprise Software"
                }
                """.formatted(name, email, companyName);

        MvcResult result = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isCreated())
                .andReturn();

        return objectMapper.readTree(result.getResponse().getContentAsString()).get("token").asText();
    }

    @Test
    void customerDealInteractionLifecycleAndTenantIsolation() throws Exception {
        String tokenCompanyA = registerAndGetToken("Priya", "priya@alpha.io", "Alpha Systems");
        String tokenCompanyB = registerAndGetToken("Liam", "liam@beta.io", "Beta Cloud");

        // Validation failure returns 400 with fieldErrors
        mockMvc.perform(post("/api/customers")
                        .header("Authorization", "Bearer " + tokenCompanyA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.name").exists());

        // Create Customer in Company A
        String customerPayload = """
                {
                  "name": "ABC Technologies",
                  "companyName": "ABC Technologies Inc.",
                  "email": "cto@abctech.com",
                  "industry": "FinTech",
                  "contactNumber": "+1-555-0142",
                  "stakeholderInfo": "CTO and VP Engineering",
                  "preferences": "Prefers guided onboarding"
                }
                """;
        MvcResult custRes = mockMvc.perform(post("/api/customers")
                        .header("Authorization", "Bearer " + tokenCompanyA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(customerPayload))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.name").value("ABC Technologies"))
                .andReturn();
        String customerId = objectMapper.readTree(custRes.getResponse().getContentAsString()).get("id").asText();

        // Create Deal in Company A
        String dealPayload = """
                {
                  "customerId": "%s",
                  "dealName": "ABC Enterprise Platform Rollout",
                  "amount": 120000.00,
                  "currency": "USD",
                  "stage": "QUALIFICATION",
                  "competitors": "Competitor X",
                  "description": "Multi-region deployment",
                  "expectedCloseDate": "2027-01-31"
                }
                """.formatted(customerId);
        MvcResult dealRes = mockMvc.perform(post("/api/deals")
                        .header("Authorization", "Bearer " + tokenCompanyA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(dealPayload))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.stage").value("QUALIFICATION"))
                .andExpect(jsonPath("$.status").value("ACTIVE"))
                .andReturn();
        String dealId = objectMapper.readTree(dealRes.getResponse().getContentAsString()).get("id").asText();

        // Tenant Isolation: Company B cannot access Company A's customer or deal
        mockMvc.perform(get("/api/customers/" + customerId)
                        .header("Authorization", "Bearer " + tokenCompanyB))
                .andExpect(status().isNotFound());
        mockMvc.perform(get("/api/deals/" + dealId)
                        .header("Authorization", "Bearer " + tokenCompanyB))
                .andExpect(status().isNotFound());

        // Cannot delete customer with existing deal
        mockMvc.perform(delete("/api/customers/" + customerId)
                        .header("Authorization", "Bearer " + tokenCompanyA))
                .andExpect(status().isConflict());

        // Record Interaction on Deal
        String interactionPayload = """
                {
                  "dealId": "%s",
                  "interactionType": "MEETING",
                  "notes": "Customer stated implementation cost is high and asked about Competitor X.",
                  "followUpCommitment": "Send ROI breakdown and onboarding plan",
                  "followUpDate": "2026-12-22"
                }
                """.formatted(dealId);
        mockMvc.perform(post("/api/interactions")
                        .header("Authorization", "Bearer " + tokenCompanyA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(interactionPayload))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.dealId").value(dealId))
                .andExpect(jsonPath("$.customerName").value("ABC Technologies"));

        // Update Deal Stage to NEGOTIATION
        mockMvc.perform(patch("/api/deals/" + dealId + "/stage")
                        .header("Authorization", "Bearer " + tokenCompanyA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"stage\": \"NEGOTIATION\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.stage").value("NEGOTIATION"))
                .andExpect(jsonPath("$.probability").value(75));

        // Record Deal Outcome CLOSED_WON
        String outcomePayload = """
                {
                  "outcome": "CLOSED_WON",
                  "strategyUsed": "ROI walkthrough + guided onboarding offer",
                  "feedback": "Customer valued implementation support over discount"
                }
                """;
        mockMvc.perform(post("/api/deals/" + dealId + "/outcome")
                        .header("Authorization", "Bearer " + tokenCompanyA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(outcomePayload))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.outcome").value("CLOSED_WON"));

        // Timeline includes creation, interaction, and outcome
        mockMvc.perform(get("/api/deals/" + dealId + "/timeline")
                        .header("Authorization", "Bearer " + tokenCompanyA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.deal.status").value("WON"))
                .andExpect(jsonPath("$.events.length()").value(3))
                .andExpect(jsonPath("$.outcomes.length()").value(1));

        // Verify unfiltered and filtered customer & deal search queries
        mockMvc.perform(get("/api/customers")
                        .header("Authorization", "Bearer " + tokenCompanyA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1));

        mockMvc.perform(get("/api/customers")
                        .param("search", "abc")
                        .param("industry", "FinTech")
                        .header("Authorization", "Bearer " + tokenCompanyA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1));

        mockMvc.perform(get("/api/deals")
                        .header("Authorization", "Bearer " + tokenCompanyA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1));

        mockMvc.perform(get("/api/deals")
                        .param("stage", "CLOSED_WON")
                        .param("riskLevel", "LOW")
                        .param("search", "Enterprise")
                        .header("Authorization", "Bearer " + tokenCompanyA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1));

        // Customer detail shows associated deal and interaction history
        mockMvc.perform(get("/api/customers/" + customerId)
                        .header("Authorization", "Bearer " + tokenCompanyA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.deals.length()").value(1))
                .andExpect(jsonPath("$.interactions.length()").value(1));
    }
}
