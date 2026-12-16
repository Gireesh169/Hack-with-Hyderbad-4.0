package com.dealmind.api.controller;

import com.dealmind.api.dto.AnalyticsDtos.*;
import com.dealmind.api.service.AnalyticsService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/analytics")
public class AnalyticsController {

    private final AnalyticsService analyticsService;

    public AnalyticsController(AnalyticsService analyticsService) {
        this.analyticsService = analyticsService;
    }

    @GetMapping("/dashboard")
    public ResponseEntity<DashboardResponse> dashboard() {
        return ResponseEntity.ok(analyticsService.getDashboardAnalytics());
    }

    @GetMapping("/objections")
    public ResponseEntity<List<LabelCount>> objections() {
        return ResponseEntity.ok(analyticsService.getDashboardAnalytics().objectionTrends());
    }

    @GetMapping("/conversion")
    public ResponseEntity<Map<String, Object>> conversion() {
        DashboardResponse d = analyticsService.getDashboardAnalytics();
        return ResponseEntity.ok(Map.of(
                "totalDeals", d.totalDeals(),
                "wonDeals", d.wonDeals(),
                "lostDeals", d.lostDeals(),
                "activeDeals", d.activeDeals(),
                "winRate", d.winRate(),
                "averageDealValue", d.averageDealValue(),
                "stageDistribution", d.stageDistribution(),
                "monthlyPerformance", d.monthlyPerformance()
        ));
    }
}
