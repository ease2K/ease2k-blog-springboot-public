package com.ease2k.blog.cache;

import com.ease2k.blog.exception.CacheRebuildException;
import io.micrometer.core.instrument.Clock;
import io.micrometer.core.instrument.Counter;
import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.core.instrument.Timer;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import java.util.concurrent.TimeUnit;
import java.util.function.Supplier;

/**
 * 每种缓存独立计时和退避，状态由调用方的重建锁保护。
 */
public final class RebuildGuard {
    private static final Logger LOG = LoggerFactory.getLogger(RebuildGuard.class);
    // 标签只使用固定缓存名，避免版本号造成高基数。
    private final String name;
    private final Clock clock;
    private final Timer success;
    private final Timer failure;
    private final Counter skipped;
    // 单调时钟的纳秒截止点，仅在退避秒数非零时有效。
    private long retryAt;
    private int delaySeconds;

    /**
     * 注册成功与失败耗时，计时器自身的次数即实际尝试次数。
     * @param name 缓存名称
     * @param metrics 应用指标注册表
     */
    public RebuildGuard(String name, MeterRegistry metrics) {
        this.name = name;
        clock = metrics.config().clock();
        success = metrics.timer("blog.cache.rebuild", "cache", name, "outcome", "success");
        failure = metrics.timer("blog.cache.rebuild", "cache", name, "outcome", "failure");
        skipped = metrics.counter("blog.cache.backoff", "cache", name);
    }

    /**
     * 锁内二次确认未命中后尝试加载，连续失败最多等待三十秒。
     * @param <T> 重建结果类型
     * @param loader 生成完整缓存的操作
     * @return 本次生成的内容
     * @throws CacheRebuildException 重建失败或尚在退避期
     */
    public <T> T load(Supplier<T> loader) {
        long start = clock.monotonicTime();
        if (delaySeconds != 0 && start - retryAt < 0) {
            skipped.increment();
            throw new CacheRebuildException(null);
        }
        T result;
        try {
            result = loader.get();
        } catch (RuntimeException error) {
            long end = clock.monotonicTime();
            failure.record(end - start, TimeUnit.NANOSECONDS);
            delaySeconds = Math.min(30, Math.max(1, delaySeconds * 2));
            retryAt = end + TimeUnit.SECONDS.toNanos(delaySeconds);
            LOG.warn("缓存 {} 重建失败，退避 {} 秒，原因类型 {}", name, delaySeconds, error.getClass().getSimpleName());
            throw new CacheRebuildException(error);
        }
        success.record(clock.monotonicTime() - start, TimeUnit.NANOSECONDS);
        delaySeconds = 0;
        return result;
    }
}
