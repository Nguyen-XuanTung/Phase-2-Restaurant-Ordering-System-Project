package org.example.controller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.example.common.BusinessException;
import org.example.dto.FoodDto;
import org.example.dto.FoodRequest;
import org.example.service.FoodService;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/foods")
@RequiredArgsConstructor
public class FoodController {

    private final FoodService foodService;

    @GetMapping
    public ResponseEntity<List<FoodDto>> getFoods(@RequestParam(required = false) Long categoryId) {
        return ResponseEntity.ok(foodService.getActiveFoods(categoryId));
    }

    @GetMapping("/{id}")
    public ResponseEntity<FoodDto> getFoodById(@PathVariable Long id) {
        return withEtag(ResponseEntity.ok(), foodService.getFoodById(id));
    }

    @GetMapping("/search")
    public ResponseEntity<List<FoodDto>> searchFoods(
            @RequestParam String q,
            @RequestParam(required = false) Long categoryId) {
        return ResponseEntity.ok(foodService.searchFoods(q, categoryId));
    }

    @PostMapping
    public ResponseEntity<FoodDto> createFood(@Valid @RequestBody FoodRequest request) {
        return withEtag(ResponseEntity.status(HttpStatus.CREATED), foodService.createFood(request));
    }

    @PutMapping("/{id}")
    public ResponseEntity<FoodDto> updateFood(
            @PathVariable Long id,
            @RequestHeader(value = HttpHeaders.IF_MATCH, required = false) String ifMatch,
            @Valid @RequestBody FoodRequest request) {
        Long ifMatchVersion = parseIfMatchVersion(ifMatch);
        return withEtag(ResponseEntity.ok(), foodService.updateFood(id, request, ifMatchVersion));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteFood(@PathVariable Long id) {
        foodService.deleteFood(id);
        return ResponseEntity.noContent().build();
    }

    private static ResponseEntity<FoodDto> withEtag(ResponseEntity.BodyBuilder builder, FoodDto dto) {
        if (dto != null && dto.version() != null) {
            builder.eTag("\"" + dto.version() + "\"");
        }
        return builder.body(dto);
    }

    private static Long parseIfMatchVersion(String ifMatch) {
        if (ifMatch == null) {
            return null;
        }
        String raw = ifMatch.trim();
        if (raw.startsWith("W/")) {
            raw = raw.substring(2).trim();
        }
        if (raw.length() >= 2 && raw.startsWith("\"") && raw.endsWith("\"")) {
            raw = raw.substring(1, raw.length() - 1).trim();
        }
        if (raw.isEmpty()) {
            throw BusinessException.invalid("VALIDATION_ERROR", "Header If-Match không hợp lệ.");
        }
        try {
            long version = Long.parseLong(raw);
            if (version < 0) {
                throw BusinessException.invalid("VALIDATION_ERROR", "Header If-Match không được âm.");
            }
            return version;
        } catch (NumberFormatException ex) {
            throw BusinessException.invalid("VALIDATION_ERROR", "Header If-Match không hợp lệ.");
        }
    }
}
