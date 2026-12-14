package org.example.platform.cache;

import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import jakarta.annotation.PreDestroy;
import org.example.dto.FoodDto;
import org.example.service.MenuCache;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.time.Duration;
import java.util.List;
import java.util.concurrent.atomic.AtomicLong;
import java.util.function.Supplier;

@Component
public final class CaffeineMenuCache implements MenuCache {
    private static final Logger log = LoggerFactory.getLogger(CaffeineMenuCache.class);
    private record Key(long generation, Long categoryId, String keyword) {}

    private final boolean enabled;
    private final AtomicLong generation = new AtomicLong();
    private final Cache<Key, List<FoodDto>> menu;
    private final Cache<Key, List<FoodDto>> search;
    private final TransactionSynchronization onCommit = new TransactionSynchronization() {
        @Override public void afterCommit() {
            // A loader racing with commit can only populate its old generation.
            generation.incrementAndGet();
        }
    };

    public CaffeineMenuCache(@Value("${menu.cache.enabled:true}") boolean enabled,
                             @Value("${menu.cache.menu-ttl:30s}") Duration menuTtl,
                             @Value("${menu.cache.search-ttl:15s}") Duration searchTtl) {
        this.enabled = enabled;
        menu = Caffeine.newBuilder().maximumSize(100).expireAfterWrite(menuTtl).recordStats().build();
        search = Caffeine.newBuilder().maximumSize(500).expireAfterWrite(searchTtl).recordStats().build();
    }

    @Override
    public List<FoodDto> read(Long categoryId, String keyword, Supplier<List<FoodDto>> load) {
        // Never publish an uncommitted value or an older transaction snapshot.
        if (!enabled || TransactionSynchronizationManager.isActualTransactionActive()) return load.get();
        var key = new Key(generation.get(), categoryId, keyword);
        return (keyword == null ? menu : search).get(key, ignored -> List.copyOf(load.get()));
    }

    @Override
    public void invalidateAfterCommit() {
        if (!enabled) return;
        if (!TransactionSynchronizationManager.isSynchronizationActive()) {
            generation.incrementAndGet();
        } else if (!TransactionSynchronizationManager.getSynchronizations().contains(onCommit)) {
            TransactionSynchronizationManager.registerSynchronization(onCommit);
        }
    }

    @PreDestroy
    public void logStats() {
        var m = menu.stats();
        var s = search.stats();
        log.info("MENU_CACHE menu_hits={} menu_misses={} search_hits={} search_misses={}",
                m.hitCount(), m.missCount(), s.hitCount(), s.missCount());
    }
}
