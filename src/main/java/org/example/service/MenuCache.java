package org.example.service;

import org.example.dto.FoodDto;
import java.util.List;
import java.util.function.Supplier;

public interface MenuCache {
    List<FoodDto> read(Long categoryId, String keyword, Supplier<List<FoodDto>> load);
    void invalidateAfterCommit();
}
