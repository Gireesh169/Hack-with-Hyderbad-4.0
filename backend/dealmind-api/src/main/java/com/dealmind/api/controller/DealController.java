package com.dealmind.api.controller;

import com.dealmind.api.dto.DealDtos.*;
import com.dealmind.api.entity.DealStage;
import com.dealmind.api.service.DealService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/deals")
public class DealController {

    private final DealService dealService;

    public DealController(DealService dealService) {
        this.dealService = dealService;
    }

    @GetMapping
    public ResponseEntity<List<DealResponse>> listDeals(
            @RequestParam(required = false) DealStage stage,
            @RequestParam(required = false) String riskLevel,
            @RequestParam(required = false) String search
    ) {
        return ResponseEntity.ok(dealService.listDeals(stage, riskLevel, search));
    }

    @PostMapping
    public ResponseEntity<DealResponse> createDeal(@Valid @RequestBody DealRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(dealService.createDeal(request));
    }

    @GetMapping("/{id}")
    public ResponseEntity<DealResponse> getDeal(@PathVariable UUID id) {
        return ResponseEntity.ok(dealService.getDeal(id));
    }

    @PutMapping("/{id}")
    public ResponseEntity<DealResponse> updateDeal(
            @PathVariable UUID id,
            @Valid @RequestBody DealRequest request
    ) {
        return ResponseEntity.ok(dealService.updateDeal(id, request));
    }

    @PatchMapping("/{id}/stage")
    public ResponseEntity<DealResponse> updateDealStage(
            @PathVariable UUID id,
            @Valid @RequestBody DealStageUpdateRequest request
    ) {
        return ResponseEntity.ok(dealService.updateStage(id, request.stage()));
    }

    @GetMapping("/{id}/timeline")
    public ResponseEntity<DealTimelineResponse> getDealTimeline(@PathVariable UUID id) {
        return ResponseEntity.ok(dealService.getTimeline(id));
    }

    @PostMapping("/{id}/outcome")
    public ResponseEntity<DealOutcomeResponse> recordDealOutcome(
            @PathVariable UUID id,
            @Valid @RequestBody DealOutcomeRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED).body(dealService.recordOutcome(id, request));
    }
}
