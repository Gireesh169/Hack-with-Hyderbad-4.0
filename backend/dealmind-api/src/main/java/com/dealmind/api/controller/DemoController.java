package com.dealmind.api.controller;

import com.dealmind.api.service.DemoSeederService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api/demo")
public class DemoController {

    private final DemoSeederService demoSeederService;

    public DemoController(DemoSeederService demoSeederService) {
        this.demoSeederService = demoSeederService;
    }

    @PostMapping("/seed")
    public ResponseEntity<Map<String, Object>> seedCurrentWorkspace() {
        return ResponseEntity.ok(demoSeederService.seedDemoDataForCurrentCompany());
    }

    @PostMapping("/bootstrap")
    public ResponseEntity<Map<String, Object>> bootstrapDemoWorkspace() {
        return ResponseEntity.ok(demoSeederService.bootstrapFictionalCompaniesAndLoginDemo());
    }
}
