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

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class AnalyticsAndDemoTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    void demoBootstrapAndDashboardAnalyticsReturnRealDatabaseMetrics() throws Exception {
        MvcResult bootRes = mockMvc.perform(post("/api/demo/bootstrap")
                        .contentType(MediaType.APPLICATION_JSON))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.auth.token").isNotEmpty())
                .andExpect(jsonPath("$.isDemo").value(true))
                .andReturn();

        String token = objectMapper.readTree(bootRes.getResponse().getContentAsString())
                .get("auth").get("token").asText();

        mockMvc.perform(get("/api/analytics/dashboard")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalCustomers").value(5))
                .andExpect(jsonPath("$.totalDeals").value(6))
                .andExpect(jsonPath("$.wonDeals").value(1))
                .andExpect(jsonPath("$.lostDeals").value(1))
                .andExpect(jsonPath("$.winRate").value(50.0))
                .andExpect(jsonPath("$.objectionTrends").isArray())
                .andExpect(jsonPath("$.competitorMentions").isArray());

        mockMvc.perform(get("/api/analytics/conversion")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.winRate").value(50.0));
    }
}
