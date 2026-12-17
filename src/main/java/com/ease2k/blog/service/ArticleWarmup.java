package com.ease2k.blog.service;

import com.ease2k.blog.exception.CacheRebuildException;
import com.ease2k.blog.owner.OwnerDatabase;
import jakarta.annotation.PreDestroy;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;

/**
 * 发布后复用列表读取路径，依次预热公开快照和搜索索引。
 */
@Component
public class ArticleWarmup {
    private final ArticleService articles;
    // 任务运行时读取最新版本，一个等待位即可覆盖连续提交。
    private final ThreadPoolExecutor worker = new ThreadPoolExecutor(1, 1, 0, TimeUnit.SECONDS,
            new ArrayBlockingQueue<>(1), Thread.ofPlatform().daemon().name("article-warmup").factory(),
            new ThreadPoolExecutor.DiscardPolicy());

    /**
     * 绑定公开文章服务。
     * @param articles 与请求共享重建锁的服务
     */
    public ArticleWarmup(ArticleService articles) {
        this.articles = articles;
    }

    /**
     * 提交线程只负责入队，预热失败由后续请求在退避结束后重试。
     */
    @EventListener(OwnerDatabase.PublicContentChanged.class)
    public void schedule() {
        worker.execute(() -> {
            try {
                articles.list();
            } catch (CacheRebuildException ignored) {
                // 重建保护器已记录失败，不能让预热影响已提交的写操作。
            }
        });
    }

    /**
     * 容器关闭时取消尚未开始的预热。
     */
    @PreDestroy
    void close() {
        worker.shutdownNow();
    }
}
