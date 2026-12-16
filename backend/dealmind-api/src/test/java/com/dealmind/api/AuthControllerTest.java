package com.dealmind.api;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class AuthControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    void registerLoginAndRoleAuthorizationFlow() throws Exception {
        String registerPayload = """
                {
                  "name": "Alice Admin",
                  "email": "alice.admin@acme.com",
                  "password": "password123",
                  "companyName": "Acme Corp",
                  "industry": "SaaS"
                }
                """;

        MvcResult regResult = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(registerPayload))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.token").isNotEmpty())
                .andExpect(jsonPath("$.user.email").value("alice.admin@acme.com"))
                .andExpect(jsonPath("$.user.role").value("ADMIN"))
                .andExpect(jsonPath("$.user.hindsightBankId").isNotEmpty())
                .andReturn();

        String adminToken = objectMapper.readTree(regResult.getResponse().getContentAsString())
                .get("token").asText();

        // Duplicate registration should return 409 Conflict
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(registerPayload))
                .andExpect(status().isConflict());

        // Unauthenticated protected endpoint returns 401
        mockMvc.perform(get("/api/customers"))
                .andExpect(status().isUnauthorized());

        // Admin creates a SALES_REPRESENTATIVE in the same company
        String createRepPayload = """
                {
                  "name": "Bob Rep",
                  "email": "bob.rep@acme.com",
                  "password": "password123",
                  "role": "SALES_REPRESENTATIVE"
                }
                """;
        mockMvc.perform(post("/api/users")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(createRepPayload))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.role").value("SALES_REPRESENTATIVE"));

        // Login as SALES_REPRESENTATIVE
        String loginPayload = """
                {
                  "email": "bob.rep@acme.com",
                  "password": "password123"
                }
                """;
        MvcResult loginResult = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(loginPayload))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.user.role").value("SALES_REPRESENTATIVE"))
                .andReturn();

        JsonNode loginNode = objectMapper.readTree(loginResult.getResponse().getContentAsString());
        String repToken = loginNode.get("token").asText();

        // /api/auth/me works for rep
        mockMvc.perform(get("/api/auth/me")
                        .header("Authorization", "Bearer " + repToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value("bob.rep@acme.com"));

        // SALES_REPRESENTATIVE cannot access ADMIN-only /api/users
        mockMvc.perform(get("/api/users")
                        .header("Authorization", "Bearer " + repToken))
                .andExpect(status().isForbidden());
    }
}
