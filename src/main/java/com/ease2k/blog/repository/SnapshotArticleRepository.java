package com.ease2k.blog.repository;

import com.ease2k.blog.cache.RebuildGuard;
import com.ease2k.blog.model.Article;
import com.ease2k.blog.model.ArticleDates;
import com.ease2k.blog.model.ArticleMedia;
import com.ease2k.blog.owner.OwnerDatabase;
import com.ease2k.blog.owner.OwnerEntries;
import io.micrometer.core.instrument.MeterRegistry;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Repository;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.node.ObjectNode;

import java.io.IOException;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * 按发布版本维护只读公开快照。
 */
@Repository
public class SnapshotArticleRepository implements ArticleRepository {

    private final Set<String> awardIds;
    private final ObjectMapper mapper;
    private final SeedArticles seeds;
    private final OwnerDatabase database;
    private final OwnerEntries owner;
    private final RebuildGuard rebuild;
    // 完整快照一次发布，版本不匹配时禁止使用旧内容。
    private volatile Snapshot current;

    /**
     * 加载奖项和首份公开快照。
     * @param mapper JSON映射器
     * @param seeds 内置文章
     * @param database 工作台数据库
     * @param owner 站主数据访问组件
     * @param metrics 指标注册表
     * @throws IOException 奖项资源读取失败
     * @throws com.ease2k.blog.exception.CacheRebuildException 依赖的缓存重建失败或正在退避
     */
    public SnapshotArticleRepository(ObjectMapper mapper, SeedArticles seeds, OwnerDatabase database, OwnerEntries owner,
                                     MeterRegistry metrics) throws IOException {
        rebuild = new RebuildGuard("snapshot", metrics);
        this.mapper = mapper;
        this.seeds = seeds;
        this.database = database;
        this.owner = owner;
        try (InputStream input = new ClassPathResource("data/awards.json").getInputStream()) {
            awardIds = Set.copyOf(mapper.readValue(input, new TypeReference<List<String>>() {}));
        }
        snapshot();
    }

    /**
     * 锁内复核公开版本。
     * @return 对应版本的完整快照
     * @throws com.ease2k.blog.exception.CacheRebuildException 依赖的缓存重建失败或正在退避
     */
    @Override
    public Snapshot snapshot() {
        long version = database.publicVersion();
        Snapshot existing = current;
        if (existing != null && existing.version() == version) return existing;
        synchronized (this) {
            version = database.publicVersion();
            if (current != null && current.version() == version) return current;
            long target = version;
            current = rebuild.load(() -> buildSnapshot(target));
            return current;
        }
    }

    /**
     * 合并文章列表、标识索引和媒体引用。
     * @param version 公开版本
     * @return 待发布的快照
     */
    private Snapshot buildSnapshot(long version) {
        List<ObjectNode> source = database.enabled() ? owner.published() : List.copyOf(seeds.entries().values());
        List<Article> entries = new ArrayList<>();
        Set<String> images = new HashSet<>();
        for (ObjectNode row : source) {
            ObjectNode canonical = row.deepCopy();
            canonical.remove(List.of("revision", "updatedAt", "publishedAt", "series"));
            for (String key : List.of("enTitle", "summary", "enSummary", "enBody")) {
                if (!canonical.hasNonNull(key)) canonical.put(key, "");
            }
            Article article = mapper.treeToValue(canonical, Article.class);
            validate(article);
            entries.add(article);
            for (String field : List.of("body", "enBody", "playground", "project")) {
                JsonNode value = canonical.path(field);
                String text = value.isTextual() ? value.asString() : mapper.writeValueAsString(value);
                ArticleMedia.referencedImageNames(text).forEach(images::add);
            }
        }
        entries.sort(Comparator.comparing((Article article) -> ArticleDates.parse(article.date()).toInstant()).reversed());
        return new Snapshot(version, List.copyOf(entries), entries.stream()
                .collect(Collectors.toUnmodifiableMap(Article::id, Function.identity())), Set.copyOf(images));
    }

    /**
     * 获取公开文章。
     * @return 按日期倒序的列表
     * @throws com.ease2k.blog.exception.CacheRebuildException 依赖的缓存重建失败或正在退避
     */
    @Override
    public List<Article> findAll() {
        return snapshot().entries();
    }

    /**
     * 按标识查询公开文章。
     * @param id 文章标识
     * @return 匹配文章
     * @throws com.ease2k.blog.exception.CacheRebuildException 依赖的缓存重建失败或正在退避
     */
    @Override
    public Optional<Article> findById(String id) {
        return Optional.ofNullable(snapshot().byId().get(id));
    }

    /**
     * 检查奖项标识。
     * @param id 文章标识
     * @return 是否为已知奖项
     */
    @Override
    public boolean hasAward(String id) {
        return awardIds.contains(id);
    }

    /**
     * 检查公开图片引用。
     * @param name 图片名
     * @return 是否允许公开访问
     * @throws com.ease2k.blog.exception.CacheRebuildException 依赖的缓存重建失败或正在退避
     */
    @Override
    public boolean exposesMedia(String name) {
        return snapshot().media().contains(name);
    }

    /**
     * 检查公开文章的必要字段。
     * @param article 文章数据
     * @throws IllegalArgumentException 标识或必填字段无效
     */
    private static void validate(Article article) {
        if (article.id() == null || !article.id().matches("[A-Za-z0-9][A-Za-z0-9_-]{0,99}")) {
            throw new IllegalArgumentException("公开文章 ID 无效: " + article.id());
        }
        if (article.title() == null || article.title().isBlank() || article.tags() == null || article.date() == null) {
            throw new IllegalArgumentException("公开文章缺少标题、标签或日期: " + article.id());
        }
        ArticleDates.parse(article.date());
        if (article.modifiedAt() != null) ArticleDates.parse(article.modifiedAt());
    }
}
