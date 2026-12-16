package com.dealmind.api.service;

import com.dealmind.api.exception.BadRequestException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;

import java.util.Map;
import java.util.Optional;

@Service
public class AiServiceClient {

    private static final Logger log = LoggerFactory.getLogger(AiServiceClient.class);
    private static final ParameterizedTypeReference<Map<String, Object>> MAP_TYPE =
            new ParameterizedTypeReference<>() {};

    private final RestClient restClient;

    public AiServiceClient(@Qualifier("aiServiceRestClient") RestClient restClient) {
        this.restClient = restClient;
    }

    public Optional<Map<String, Object>> postSafely(String path, Map<String, Object> payload) {
        try {
            Map<String, Object> body = restClient.post()
                    .uri(path)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(payload)
                    .retrieve()
                    .body(MAP_TYPE);
            return Optional.ofNullable(body);
        } catch (RestClientResponseException ex) {
            log.warn("AI service {} returned HTTP {}: {}", path, ex.getStatusCode(), ex.getResponseBodyAsString());
            return Optional.empty();
        } catch (Exception ex) {
            log.warn("AI service {} unavailable: {}", path, ex.getMessage());
            return Optional.empty();
        }
    }

    public Map<String, Object> postRequired(String path, Map<String, Object> payload) {
        try {
            Map<String, Object> body = restClient.post()
                    .uri(path)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(payload)
                    .retrieve()
                    .body(MAP_TYPE);
            return body != null ? body : Map.of();
        } catch (RestClientResponseException ex) {
            throw new BadRequestException("AI service error (" + ex.getStatusCode().value() + "): " + ex.getResponseBodyAsString());
        } catch (Exception ex) {
            throw new BadRequestException("AI service unavailable: " + ex.getMessage());
        }
    }

    public Map<String, Object> getRequired(String pathWithQuery) {
        try {
            Map<String, Object> body = restClient.get()
                    .uri(pathWithQuery)
                    .retrieve()
                    .body(MAP_TYPE);
            return body != null ? body : Map.of();
        } catch (RestClientResponseException ex) {
            throw new BadRequestException("AI service error (" + ex.getStatusCode().value() + "): " + ex.getResponseBodyAsString());
        } catch (Exception ex) {
            throw new BadRequestException("AI service unavailable: " + ex.getMessage());
        }
    }
}
