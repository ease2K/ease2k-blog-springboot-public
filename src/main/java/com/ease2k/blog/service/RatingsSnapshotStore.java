package com.ease2k.blog.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.dao.DataAccessException;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.node.ObjectNode;

import java.time.Instant;
import java.time.format.DateTimeParseException;
import java.util.Optional;

@Component
@ConditionalOnProperty(name = "blog.ratings-cache.enabled", havingValue = "true")
class RatingsSnapshotStore {

    private static final Logger LOG = LoggerFactory.getLogger(RatingsSnapshotStore.class);
    private static final String KEY_PREFIX = "ease2k:blog:public:ratings:v1:";

    private final StringRedisTemplate redis;
    private final ObjectMapper mapper;

    RatingsSnapshotStore(StringRedisTemplate redis, ObjectMapper mapper) {
        this.redis = redis;
        this.mapper = mapper;
    }

    Optional<ObjectNode> load(String platform, String handle) {
        try {
            String cached = redis.opsForValue().get(key(platform, handle));
            if (cached == null) {
                return Optional.empty();
            }
            ObjectNode value = mapper.readValue(cached, ObjectNode.class);
            if (value != null && value.path("history").isArray() && !value.path("history").isEmpty()
                    && value.path("rating").isIntegralNumber() && value.path("maxRating").isIntegralNumber()) {
                Instant.parse(value.path("fetchedAt").asString(""));
                return Optional.of(value.put("stale", true));
            }
        } catch (DataAccessException | JacksonException | DateTimeParseException error) {
            LOG.warn("{} Rating 无法从 Redis 恢复 ({})", platform, error.toString());
        }
        return Optional.empty();
    }

    void save(String platform, String handle, ObjectNode value) {
        try {
            // 最近一次成功记录保留到同平台、同账号下一次刷新成功。
            redis.opsForValue().set(key(platform, handle), mapper.writeValueAsString(value));
        } catch (DataAccessException | JacksonException error) {
            LOG.warn("{} Rating 无法写入 Redis ({})", platform, error.toString());
        }
    }

    private static String key(String platform, String handle) {
        return KEY_PREFIX + platform + ":" + handle;
    }
}
