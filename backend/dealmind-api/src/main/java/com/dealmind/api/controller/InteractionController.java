package com.dealmind.api.controller;

import com.dealmind.api.dto.InteractionDtos.*;
import com.dealmind.api.service.InteractionService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/interactions")
public class InteractionController {

    private final InteractionService interactionService;

    public InteractionController(InteractionService interactionService) {
        this.interactionService = interactionService;
    }

    @GetMapping
    public ResponseEntity<List<InteractionResponse>> listInteractions(
            @RequestParam(required = false) UUID dealId,
            @RequestParam(required = false) UUID customerId
    ) {
        return ResponseEntity.ok(interactionService.listInteractions(dealId, customerId));
    }

    @PostMapping
    public ResponseEntity<InteractionResponse> createInteraction(@Valid @RequestBody InteractionRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(interactionService.createInteraction(request));
    }
}
