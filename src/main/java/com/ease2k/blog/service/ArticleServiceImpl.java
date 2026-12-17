package com.ease2k.blog.service;

import com.ease2k.blog.cache.RebuildGuard;
import com.ease2k.blog.model.Article;
import com.ease2k.blog.repository.ArticleRepository;
import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.core.instrument.Timer;
import org.springframework.stereotype.Service;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.node.ObjectNode;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.regex.Pattern;

/**
 * 提供基于公开快照的列表和检索。
 */
@Service
public class ArticleServiceImpl implements ArticleService {

    private static final Pattern CODE_BLOCK = Pattern.compile("(?s)```.*?```");
    private static final Pattern MARKDOWN_MARKS = Pattern.compile("[#*_`~>|]");
    private static final Pattern WHITESPACE = Pattern.compile("\\s+");

    private final ArticleRepository repository;
    private final ObjectMapper mapper;
    private final RedisSearchCache searchCache;
    private final Timer searchDuration;
    private final RebuildGuard rebuild;
    // 列表和检索字段始终来自同一个版本。
    private volatile Index index;

    /**
     * 初始化搜索缓存和重建指标。
     * @param repository 文章仓库
     * @param mapper JSON映射器
     * @param searchCache 可选搜索缓存
     * @param metrics 指标注册表
     */
    public ArticleServiceImpl(ArticleRepository repository, ObjectMapper mapper, Optional<RedisSearchCache> searchCache,
                              MeterRegistry metrics) {
        rebuild = new RebuildGuard("index", metrics);
        this.repository = repository;
        this.mapper = mapper;
        this.searchCache = searchCache.orElse(null);
        this.searchDuration = Timer.builder("blog.search.duration")
                .description("公开文章搜索耗时")
                .tag("mode", searchCache.isPresent() ? "redis" : "local")
                .publishPercentiles(0.95)
                .register(metrics);
    }

    /**
     * 读取当前版本摘要，预热复用此路径。
     * @return 公开文章摘要
     * @throws com.ease2k.blog.exception.CacheRebuildException 依赖的缓存重建失败或正在退避
     */
    @Override
    public List<ObjectNode> list() {
        ArticleRepository.Snapshot snapshot = repository.snapshot();
        return index(snapshot).entries();
    }

    /**
     * 读取公开详情。
     * @param id 文章标识
     * @return 匹配的文章
     * @throws com.ease2k.blog.exception.CacheRebuildException 依赖的缓存重建失败或正在退避
     */
    @Override
    public Optional<Article> findById(String id) {
        return repository.findById(id);
    }

    /**
     * 读取订阅内容。
     * @return 公开文章列表
     * @throws com.ease2k.blog.exception.CacheRebuildException 依赖的缓存重建失败或正在退避
     */
    @Override
    public List<Article> articlesForFeed() {
        return repository.findAll();
    }

    /**
     * 查询奖项。
     * @param id 文章标识
     * @return 是否存在
     */
    @Override
    public boolean hasAward(String id) {
        return repository.hasAward(id);
    }

    /**
     * 规范化查询并统计耗时。
     * @param query 查询文本
     * @return 匹配结果
     * @throws com.ease2k.blog.exception.CacheRebuildException 依赖的缓存重建失败或正在退避
     */
    @Override
    public List<ObjectNode> search(String query) {
        String value = query.strip().toLowerCase(Locale.ROOT);
        if (value.isEmpty()) {
            return List.of();
        }
        String keyword = value.substring(0, Math.min(200, value.length()));
        return searchDuration.record(() -> searchKeyword(keyword));
    }

    /**
     * 按快照版本隔离搜索结果。
     * @param keyword 规范化关键词
     * @return 匹配的摘要
     * @throws com.ease2k.blog.exception.CacheRebuildException 依赖的缓存重建失败或正在退避
     */
    private List<ObjectNode> searchKeyword(String keyword) {
        ArticleRepository.Snapshot snapshot = repository.snapshot();
        if (searchCache == null) {
            return searchSnapshot(snapshot, keyword);
        }
        return searchCache.getOrLoad(snapshot.version(), keyword, () -> searchSnapshot(snapshot, keyword));
    }

    /**
     * 从指定版本筛选条目。
     * @param snapshot 公开快照
     * @param keyword 规范化关键词
     * @return 最多三十个结果
     * @throws com.ease2k.blog.exception.CacheRebuildException 依赖的缓存重建失败或正在退避
     */
    private List<ObjectNode> searchSnapshot(ArticleRepository.Snapshot snapshot, String keyword) {
        return index(snapshot).searchEntries().stream()
                .map(entry -> searchEntry(entry, keyword))
                .flatMap(Optional::stream)
                .limit(30)
                .toList();
    }

    /**
     * 查找首次匹配字段。
     * @param entry 检索条目
     * @param keyword 规范化关键词
     * @return 带摘录的摘要副本
     */
    private Optional<ObjectNode> searchEntry(SearchEntry entry, String keyword) {
        for (int i = 0; i < entry.fields().size(); i++) {
            if (!entry.lowercaseFields().get(i).contains(keyword)) {
                continue;
            }
            // 摘录和语言提示取决于当前查询，只写入副本，避免串到列表或其他搜索。
            ObjectNode result = entry.summary().deepCopy();
            if (i == 1 || i == 3 || i == 5) {
                result.put("searchLanguage", "en");
            }
            result.put("searchSnippet", i < 2 ? result.path("summary").asString() : snippet(entry.fields().get(i), keyword));
            return Optional.of(result);
        }
        return Optional.empty();
    }

    /**
     * 双重检查版本并串行重建。
     * @param snapshot 公开快照
     * @return 指定快照的索引
     * @throws com.ease2k.blog.exception.CacheRebuildException 依赖的缓存重建失败或正在退避
     */
    private Index index(ArticleRepository.Snapshot snapshot) {
        Index existing = index;
        if (existing != null && existing.version() == snapshot.version()) return existing;
        synchronized (this) {
            existing = index;
            if (existing != null && existing.version() == snapshot.version()) return existing;
            Index updated = rebuild.load(() -> buildIndex(snapshot));
            // 并发中的旧请求仍可以完成，旧快照不能覆盖已经生效的新缓存。
            if (existing == null || updated.version() > existing.version()) index = updated;
            return updated;
        }
    }

    /**
     * 同时构建摘要与小写字段。
     * @param snapshot 公开快照
     * @return 完整索引
     */
    private Index buildIndex(ArticleRepository.Snapshot snapshot) {
        List<ObjectNode> summaries = new ArrayList<>(snapshot.entries().size());
        List<SearchEntry> searchEntries = new ArrayList<>(snapshot.entries().size());
        for (Article article : snapshot.entries()) {
            ObjectNode summary = indexEntry(mapper, article);
            // 字段顺序决定摘录来源和语言。随发布快照统一更新大小写索引。
            List<String> fields = List.of(article.title(), article.enTitle(), article.summary(), article.enSummary(),
                    article.body(), article.enBody(), String.join(" ", article.tags()));
            summaries.add(summary);
            searchEntries.add(new SearchEntry(summary, fields, fields.stream()
                    .map(text -> text.toLowerCase(Locale.ROOT)).toList()));
        }
        return new Index(snapshot.version(), List.copyOf(summaries), List.copyOf(searchEntries));
    }

    /**
     * 提取列表字段。
     * @param mapper JSON映射器
     * @param article 文章数据
     * @return 单篇文章摘要
     */
    private static ObjectNode indexEntry(ObjectMapper mapper, Article article) {
        ObjectNode result = mapper.valueToTree(article);
        result.remove(List.of("body", "enBody", "playground"));
        // 公开快照只包含有正文的文章，索引只返回正文可用标记。
        result.put("hasBody", true);
        result.put("hasEnglishBody", !article.enBody().isBlank());
        String summary = article.summary();
        if (summary.isBlank() || "-".equals(summary.strip()) || "—".equals(summary.strip())) {
            result.put("summary", snippet(article.body(), ""));
        }
        return result;
    }

    /**
     * 截取匹配位置附近的文本。
     * @param text 原文
     * @param keyword 规范化关键词
     * @return 搜索摘录
     */
    private static String snippet(String text, String keyword) {
        String plain = CODE_BLOCK.matcher(text).replaceAll(" ");
        plain = MARKDOWN_MARKS.matcher(plain).replaceAll(" ");
        plain = WHITESPACE.matcher(plain).replaceAll(" ").strip();
        int match = plain.toLowerCase(Locale.ROOT).indexOf(keyword);
        int start = Math.max(0, match - 45);
        int end = Math.min(plain.length(), start + 140);
        return (start > 0 ? "…" : "") + plain.substring(start, end) + (end < plain.length() ? "…" : "");
    }

    /**
     * 保留原始和小写字段。
     * @param summary 摘要
     * @param fields 检索字段
     * @param lowercaseFields 小写字段
     */
    private record SearchEntry(ObjectNode summary, List<String> fields, List<String> lowercaseFields) {
    }

    /**
     * 组合同一版本的列表和检索条目。
     * @param version 公开版本
     * @param entries 文章列表
     * @param searchEntries 搜索条目
     */
    private record Index(long version, List<ObjectNode> entries, List<SearchEntry> searchEntries) {
    }
}
