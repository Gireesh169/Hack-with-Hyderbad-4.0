package com.dealmind.api.controller;

import com.dealmind.api.dto.HealthResponse;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.client.RestClient;

import javax.sql.DataSource;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;

@RestController
@RequestMapping("/api")
public class HealthController {

    private final DataSource dataSource;
    private final RestClient aiServiceRestClient;

    public HealthController(
            DataSource dataSource,
            @Qualifier("aiServiceRestClient") RestClient aiServiceRestClient
    ) {
        this.dataSource = dataSource;
        this.aiServiceRestClient = aiServiceRestClient;
    }

    @GetMapping("/health")
    public ResponseEntity<HealthResponse> health() {
        Map<String, Object> dependencies = new LinkedHashMap<>();
        boolean dbHealthy = checkDatabase(dependencies);
        checkAiService(dependencies);

        String overallStatus = dbHealthy ? "UP" : "DEGRADED";
        HealthResponse response = new HealthResponse(
                overallStatus,
                "dealmind-api",
                System.getProperty("java.version"),
                Instant.now(),
                dependencies
        );
        return ResponseEntity.ok(response);
    }

    private boolean checkDatabase(Map<String, Object> dependencies) {
        Map<String, Object> dbStatus = new LinkedHashMap<>();
        try (Connection connection = dataSource.getConnection();
             PreparedStatement statement = connection.prepareStatement("SELECT 1");
             ResultSet resultSet = statement.executeQuery()) {
            boolean valid = resultSet.next() && resultSet.getInt(1) == 1;
            dbStatus.put("status", valid ? "UP" : "DOWN");
            dbStatus.put("database", connection.getMetaData().getDatabaseProductName());
            dbStatus.put("version", connection.getMetaData().getDatabaseProductVersion());
            dependencies.put("postgresql", dbStatus);
            return valid;
        } catch (Exception ex) {
            dbStatus.put("status", "DOWN");
            dbStatus.put("error", ex.getMessage());
            dependencies.put("postgresql", dbStatus);
            return false;
        }
    }

    @SuppressWarnings("unchecked")
    private void checkAiService(Map<String, Object> dependencies) {
        Map<String, Object> aiStatus = new LinkedHashMap<>();
        try {
            Map<String, Object> body = aiServiceRestClient.get()
                    .uri("/health")
                    .retrieve()
                    .body(Map.class);
            aiStatus.put("status", body != null && "UP".equals(body.get("status")) ? "UP" : "DEGRADED");
            if (body != null) {
                aiStatus.put("details", body);
            }
        } catch (Exception ex) {
            aiStatus.put("status", "DOWN");
            aiStatus.put("error", ex.getClass().getSimpleName() + ": " + ex.getMessage());
        }
        dependencies.put("aiService", aiStatus);
    }
}
