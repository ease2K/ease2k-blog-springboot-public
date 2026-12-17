package com.ease2k.blog.owner;

import com.ease2k.blog.config.BlogSite;
import com.ease2k.blog.exception.CacheRebuildException;
import com.ease2k.blog.repository.SeedArticles;
import com.ease2k.blog.repository.SnapshotArticleRepository;
import com.ease2k.blog.service.ArticleServiceImpl;
import com.ease2k.blog.service.ArticleWarmup;
import io.micrometer.core.instrument.MockClock;
import io.micrometer.core.instrument.simple.SimpleConfig;
import io.micrometer.core.instrument.simple.SimpleMeterRegistry;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.context.annotation.AnnotationConfigApplicationContext;
import org.springframework.core.env.StandardEnvironment;
import tools.jackson.databind.ObjectMapper;

import java.nio.file.Path;
import java.time.Duration;
import java.util.Optional;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.stream.IntStream;

import static org.junit.jupiter.api.Assertions.*;

/**
 * 使用随应用发布的文章和显式指定的临时 PostgreSQL 验证公开缓存。
 */
class PublicCacheTest {
    private final ObjectMapper mapper = new ObjectMapper();
    // 退避使用模拟时钟，后台线程仍按真实调度运行。
    private final MockClock clock = new MockClock();
    private final SimpleMeterRegistry metrics = new SimpleMeterRegistry(SimpleConfig.DEFAULT, clock);

    /**
     * 同时释放一百个读取任务，验证版本更新后只重建一次快照和索引。
     * @throws Exception 初始化或并发任务失败
     */
    @Test
    void simultaneousReads() throws Exception {
        var version = new java.util.concurrent.atomic.AtomicLong();
        var database = new OwnerDatabase("", "", "", "", event -> {}) {
            /**
             * 模拟公开写入后的版本变化。
             * @return 测试版本
             */
            @Override
            public long publicVersion() {
                return version.get();
            }
        };
        var seeds = new SeedArticles(mapper, new BlogSite(new StandardEnvironment(), "", ""));
        var repository = new SnapshotArticleRepository(mapper, seeds, database, null, metrics);
        var service = new ArticleServiceImpl(repository, mapper, Optional.empty(), metrics);
        var before = service.list();
        version.incrementAndGet();
        var start = new CountDownLatch(1);
        try (var pool = Executors.newVirtualThreadPerTaskExecutor()) {
            var tasks = IntStream.range(0, 100).mapToObj(i -> pool.submit(() -> {
                start.await();
                return service.list();
            })).toList();
            start.countDown();
            var updated = tasks.getFirst().get(10, TimeUnit.SECONDS);
            assertNotSame(before, updated);
            for (var task : tasks) assertSame(updated, task.get(10, TimeUnit.SECONDS));
        }
        assertEquals(2, successes("snapshot"));
        assertEquals(2, successes("index"));
    }

    /**
     * 只连接显式指定的本机临时测试库，验证提交事件、回滚、私密内容和故障恢复。
     * @param directory 测试工作台目录
     * @throws Exception 数据库初始化或预热等待失败
     */
    @Test
    @EnabledIfEnvironmentVariable(named = "BLOG_TEST_PG_PORT", matches = "[0-9]+")
    void committedChanges(@TempDir Path directory) throws Exception {
        try (var context = new AnnotationConfigApplicationContext()) {
            String url = "jdbc:postgresql://127.0.0.1:" + System.getenv("BLOG_TEST_PG_PORT") + "/cache_test";
            var db = new OwnerDatabase(directory.toString(), url, "cache_test", "", context);
            context.registerBean(OwnerDatabase.class, () -> db);
            var seeds = new SeedArticles(mapper, new BlogSite(new StandardEnvironment(), "", ""));
            var owner = new PostgresOwnerEntries(db, seeds, mapper);
            var repo = new SnapshotArticleRepository(mapper, seeds, db, owner, metrics);
            var service = new ArticleServiceImpl(repo, mapper, Optional.empty(), metrics);
            context.registerBean(ArticleServiceImpl.class, () -> service);
            context.register(ArticleWarmup.class);
            context.refresh();
            var row = seeds.entries().values().iterator().next().deepCopy();
            String id = row.path("id").asString();
            assertTrue(service.findById(id).isPresent());
            var entries = db.mapper(OwnerEntryMapper.class);
            row.put("visibility", "private");
            assertThrows(IllegalStateException.class, () -> db.transaction(true, () -> {
                entries.saveEntry(id, row.toString(), 1, false, "test");
                throw new IllegalStateException();
            }));
            db.transaction(false, () -> null);
            assertNull(entries.entry(id));
            assertEquals(0, db.publicVersion());
            assertEquals(0, successes("index"));
            db.transaction(true, () -> {
                entries.saveEntry(id, row.toString(), 1, false, "test");
                return null;
            });
            // 在任何请求发出之前等待预热指标，排除请求触发重建的可能。
            for (int i = 0; i < 500 && successes("index") == 0; i++) Thread.sleep(10);
            assertEquals(1, successes("index"));
            assertTrue(service.findById(id).isEmpty());
            assertTrue(service.list().stream().noneMatch(item -> id.equals(item.path("id").asString())));
            // 模拟损坏的公开记录，旧快照不能用于降级。
            db.transaction(true, () -> {
                entries.saveEntry(id, "{", 2, false, "test");
                return null;
            });
            assertThrows(CacheRebuildException.class, service::list);
            assertThrows(CacheRebuildException.class, () -> service.findById(id));
            db.transaction(true, () -> {
                entries.saveEntry(id, row.toString(), 3, true, "test");
                return null;
            });
            clock.add(Duration.ofSeconds(1));
            assertTrue(service.findById(id).isEmpty());
            assertEquals(3, successes("snapshot"));
        }
    }

    /**
     * 统计实际完成的重建，不计入缓存命中。
     * @param cache 缓存名称
     * @return 成功次数
     */
    private long successes(String cache) {
        return metrics.get("blog.cache.rebuild").tags("cache", cache, "outcome", "success").timer().count();
    }
}
