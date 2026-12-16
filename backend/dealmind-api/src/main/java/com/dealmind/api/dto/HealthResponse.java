package com.dealmind.api.dto;

import java.time.Instant;
import java.util.Map;

public record HealthResponse(
        String status,
        String service,
        String javaVersion,
        Instant timestamp,
        Map<String, Object> dependencies
) {
}
