package com.ease2k.blog.service;

import io.micrometer.core.instrument.Counter;
import io.micrometer.core.instrument.MeterRegistry;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.dao.DataAccessException;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.ObjectReader;
import tools.jackson.databind.node.ObjectNode;

import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.List;
import java.util.UUID;
import java.util.function.Supplier;

@Component
@ConditionalOnProperty(name = "blog.search-cache.enabled", havingValue = "true")
class RedisSearchCache {

    private static final Logger LOG = LoggerFactory.getLogger(RedisSearchCache.class);
    private static final Duration TTL = Duration.ofMinutes(2);

    // 公开内容版本在进程内计数。重启后使用新前缀，避免读到相同版本号的旧结果。
    private final String keyPrefix = "ease2k:blog:search:" + UUID.randomUUID() + ":";
    private final StringRedisTemplate redis;
    private final ObjectMapper mapper;
    private final ObjectReader reader;
    private final Counter hits;
    private final Counter misses;
    private final Counter fallbacks;

    RedisSearchCache(StringRedisTemplate redis, ObjectMapper mapper, MeterRegistry metrics) {
        this.redis = redis;
        this.mapper = mapper;
        this.reader = mapper.readerForListOf(ObjectNode.class);
        this.hits = metrics.counter("blog.search.cache.requests", "outcome", "hit");
        this.misses = metrics.counter("blog.search.cache.requests", "outcome", "miss");
        this.fallbacks = metrics.counter("blog.search.cache.requests", "outcome", "fallback");
    }

    List<ObjectNode> getOrLoad(long version, String keyword, Supplier<List<ObjectNode>> search) {
        // 搜索长度上限可能截断代理对。此时跳过缓存，避免 UTF-8 替换字符导致键冲突。
        if (!StandardCharsets.UTF_8.newEncoder().canEncode(keyword)) {
            return search.get();
        }
        String key = keyPrefix + version + ":" + keyword;
        try {
            String cached = redis.opsForValue().get(key);
            if (cached != null) {
                List<ObjectNode> result = reader.readValue(cached);
                if (result != null && !result.isEmpty()) {
                    hits.increment();
                    return result;
                }
            }
        } catch (DataAccessException | JacksonException error) {
            fallbacks.increment();
            LOG.debug("读取 Redis 搜索缓存失败", error);
            return search.get();
        }

        List<ObjectNode> result = search.get();
        if (!result.isEmpty()) {
            try {
                redis.opsForValue().set(key, mapper.writeValueAsString(result), TTL);
            } catch (DataAccessException | JacksonException error) {
                fallbacks.increment();
                LOG.debug("写入 Redis 搜索缓存失败", error);
                return result;
            }
        }
        misses.increment();
        return result;
    }
}
