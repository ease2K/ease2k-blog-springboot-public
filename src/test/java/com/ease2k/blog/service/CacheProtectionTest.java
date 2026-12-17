package com.ease2k.blog.service;

import com.ease2k.blog.cache.RebuildGuard;
import com.ease2k.blog.exception.CacheRebuildException;
import com.ease2k.blog.handler.CacheRebuildExceptionHandler;
import io.micrometer.core.instrument.MockClock;
import io.micrometer.core.instrument.simple.SimpleConfig;
import io.micrometer.core.instrument.simple.SimpleMeterRegistry;
import org.junit.jupiter.api.Test;

import java.time.Duration;
import java.util.concurrent.TimeUnit;

import static org.junit.jupiter.api.Assertions.*;

/**
 * 使用模拟时钟验证退避边界，用实际缓存维护过程验证淘汰。
 */
class CacheProtectionTest {
    /**
     * 连续模拟加载失败，确认精确截止点、最大延迟及成功后的重置。
     */
    @Test
    void backoffAndRecovery() {
        var clock = new MockClock();
        var metrics = new SimpleMeterRegistry(SimpleConfig.DEFAULT, clock);
        var guard = new RebuildGuard("snapshot", metrics);
        for (int delay : new int[]{1, 2, 4, 8, 16, 30, 30}) {
            var error = assertThrows(CacheRebuildException.class, () -> guard.load(() -> {
                clock.add(Duration.ofMillis(10));
                throw new IllegalStateException();
            }));
            assertNotNull(error.getCause());
            clock.add(Duration.ofSeconds(delay).minusNanos(1));
            assertNull(assertThrows(CacheRebuildException.class, () -> guard.load(() -> fail())).getCause());
            clock.add(Duration.ofNanos(1));
        }
        assertEquals(7, metrics.get("blog.cache.backoff").counter().count());
        var failures = metrics.get("blog.cache.rebuild").tag("outcome", "failure").timer();
        assertEquals(7, failures.count());
        assertEquals(70, failures.totalTime(TimeUnit.MILLISECONDS), 0.001);
        assertTrue(guard.load(() -> true));
        assertThrows(CacheRebuildException.class, () -> guard.load(() -> { throw new IllegalStateException(); }));
        clock.add(Duration.ofSeconds(1));
        assertTrue(guard.load(() -> true));
        assertEquals(2, metrics.get("blog.cache.rebuild").tag("outcome", "success").timer().count());
    }

    /**
     * 手动调用处理器，验证失败响应不暴露底层原因。
     */
    @Test
    void unavailableResponse() {
        var error = new CacheRebuildException(new IllegalStateException("internal"));
        var response = new CacheRebuildExceptionHandler().unavailable(error);
        assertEquals(503, response.getStatusCode().value());
        assertEquals("no-store", response.getHeaders().getCacheControl());
        assertEquals(java.util.Map.of("error", "公开内容暂时不可用，请稍后重试"), response.getBody());
    }

    /**
     * 逐出超过预算的正文，验证多个较小条目合计也受权重限制。
     */
    @Test
    void boundedMarkdown() {
        var cache = HtmlPageRenderer.bodyCache(1024);
        var large = new HtmlPageRenderer.BodyKey("big", false);
        cache.put(large, new HtmlPageRenderer.RenderedBody("文".repeat(500), "html"));
        cache.cleanUp();
        assertNull(cache.getIfPresent(large));
        for (int i = 0; i < 100; i++) {
            cache.put(new HtmlPageRenderer.BodyKey("id" + i, false),
                    new HtmlPageRenderer.RenderedBody("正文", "<p>正文</p>"));
        }
        cache.cleanUp();
        assertTrue(cache.estimatedSize() > 0 && cache.estimatedSize() <= 4);
        assertTrue(cache.policy().eviction().orElseThrow().weightedSize().orElseThrow() <= 1024);
    }
}
