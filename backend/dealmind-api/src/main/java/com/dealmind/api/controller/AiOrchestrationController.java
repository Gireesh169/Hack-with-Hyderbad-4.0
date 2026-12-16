package com.dealmind.api.controller;

import com.dealmind.api.service.AiOrchestrationService;
import jakarta.validation.constraints.NotBlank;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api")
public class AiOrchestrationController {

    private final AiOrchestrationService aiOrchestrationService;

    public AiOrchestrationController(AiOrchestrationService aiOrchestrationService) {
        this.aiOrchestrationService = aiOrchestrationService;
    }

    public record QueryRequest(String query) {}
    public record AnalyzeRequest(String notes) {}
    public record RecommendRequest(Boolean useMemory) {}
    public record AssistantRequest(@NotBlank String question, UUID dealId, UUID customerId) {}

    @PostMapping("/ai/analyze/{dealId}")
    public ResponseEntity<Map<String, Object>> analyzeDeal(
            @PathVariable UUID dealId,
            @RequestBody(required = false) AnalyzeRequest request
    ) {
        return ResponseEntity.ok(aiOrchestrationService.analyzeLatestInteraction(
                dealId, request != null ? request.notes() : null));
    }

    @PostMapping("/ai/recommend/{dealId}")
    public ResponseEntity<Map<String, Object>> recommend(
            @PathVariable UUID dealId,
            @RequestBody(required = false) RecommendRequest request
    ) {
        boolean useMemory = request == null || request.useMemory() == null || request.useMemory();
        return ResponseEntity.ok(aiOrchestrationService.generateRecommendation(dealId, useMemory));
    }

    @PostMapping("/ai/recall/{dealId}")
    public ResponseEntity<Map<String, Object>> recall(
            @PathVariable UUID dealId,
            @RequestBody(required = false) QueryRequest request
    ) {
        return ResponseEntity.ok(aiOrchestrationService.recallForDeal(
                dealId, request != null ? request.query() : null));
    }

    @PostMapping("/ai/reflect/{dealId}")
    public ResponseEntity<Map<String, Object>> reflect(
            @PathVariable UUID dealId,
            @RequestBody(required = false) QueryRequest request
    ) {
        return ResponseEntity.ok(aiOrchestrationService.reflectForDeal(
                dealId, request != null ? request.query() : null));
    }

    @PostMapping("/ai/meeting-prep/{dealId}")
    public ResponseEntity<Map<String, Object>> meetingPrep(@PathVariable UUID dealId) {
        return ResponseEntity.ok(aiOrchestrationService.generateMeetingPrep(dealId));
    }

    @PostMapping("/ai/risk-analysis/{dealId}")
    public ResponseEntity<Map<String, Object>> riskAnalysis(@PathVariable UUID dealId) {
        return ResponseEntity.ok(aiOrchestrationService.analyzeDealRisk(dealId));
    }

    @PostMapping("/ai/assistant")
    public ResponseEntity<Map<String, Object>> assistant(@RequestBody AssistantRequest request) {
        return ResponseEntity.ok(aiOrchestrationService.askAssistant(
                request.question(), request.dealId(), request.customerId()));
    }

    @GetMapping("/memories")
    public ResponseEntity<Map<String, Object>> listMemories(
            @RequestParam(required = false) UUID customerId,
            @RequestParam(required = false) UUID dealId,
            @RequestParam(defaultValue = "50") int limit
    ) {
        return ResponseEntity.ok(aiOrchestrationService.listCompanyMemories(customerId, dealId, limit));
    }
}
