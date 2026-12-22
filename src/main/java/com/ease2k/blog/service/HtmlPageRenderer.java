package com.ease2k.blog.service;

import com.ease2k.blog.model.ArticleDates;
import com.ease2k.blog.config.BlogSite;
import com.ease2k.blog.model.Article;
import com.ease2k.blog.owner.OwnerDatabase;
import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import jakarta.servlet.http.HttpServletRequest;
import org.commonmark.ext.gfm.tables.TablesExtension;
import org.commonmark.parser.Parser;
import org.commonmark.renderer.html.HtmlRenderer;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Service;
import org.springframework.web.util.HtmlUtils;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.node.ObjectNode;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * 渲染首屏和公开文章正文。
 */
@Service
public class HtmlPageRenderer implements PageRenderer {

    private static final String ROOT = "<div id=\"root\"></div>";
    private static final String NOINDEX = "<meta name=\"robots\" content=\"noindex\">";
    private static final String TEMPLATE_TITLE = "<title>eAs1nGG-_- / ease2k</title>";
    // 首屏摘要与前端路由切换时的中英文文案保持一致。
    private static final String DESCRIPTION_ZH = "ease2K 的个人博客，记录 AI 全栈开发、Java 后端、数据库、开源项目、算法竞赛经历与日常生活。";
    private static final String DESCRIPTION_EN = "Personal blog of ease2K on AI full-stack development, Java backends, databases, open source, past programming contests and daily life.";

    private final BlogSite site;
    private final ArticleService articles;
    private final ObjectMapper mapper;
    private final String template;
    private final OwnerDatabase owner;
    // 按原文和 HTML 的估算字节数限制总权重。
    private final Cache<BodyKey, RenderedBody> renderedBodies;
    private final Parser markdown = Parser.builder().extensions(List.of(TablesExtension.create())).build();
    private final HtmlRenderer html = HtmlRenderer.builder().extensions(List.of(TablesExtension.create()))
            .escapeHtml(true).sanitizeUrls(true)
            .attributeProviderFactory(context -> (node, tag, attributes) -> {
                if ("img".equals(tag)) {
                    attributes.put("loading", "lazy");
                    attributes.put("decoding", "async");
                }
            }).build();

    /**
     * 初始化页面模板和正文缓存。
     * @param site 站点配置
     * @param articles 文章服务
     * @param mapper JSON映射器
     * @param owner 站主数据访问组件
     * @param maxBytes 缓存预算字节数
     * @throws IOException 模板读取失败
     * @throws IllegalArgumentException 缓存预算为负数
     * @throws IllegalStateException 页面模板缺少必要标记
     */
    public HtmlPageRenderer(BlogSite site, ArticleService articles, ObjectMapper mapper, OwnerDatabase owner,
                            @Value("${blog.markdown-cache.max-bytes:33554432}") long maxBytes) throws IOException {
        renderedBodies = bodyCache(maxBytes);
        this.site = site;
        this.articles = articles;
        this.mapper = mapper;
        this.owner = owner;
        template = new ClassPathResource("static/index.html").getContentAsString(StandardCharsets.UTF_8);
        if (!template.contains(ROOT) || !template.contains(TEMPLATE_TITLE) || !template.contains(NOINDEX)) {
            throw new IllegalStateException("前端产物缺少页面模板标记，请重新运行 Vite 构建");
        }
    }

    /**
     * 渲染页面和客户端初始状态。
     * @param request 页面请求
     * @param article 文章数据
     * @return 完整页面
     */
    @Override
    public String render(HttpServletRequest request, Article article) {
        String path = request.getRequestURI();
        String language = request.getParameter("lang");
        String acceptedLanguage = request.getHeader("Accept-Language");
        boolean english = "en".equals(language) || !"zh".equals(language)
                && acceptedLanguage != null && !acceptedLanguage.toLowerCase(Locale.ROOT).startsWith("zh");
        String lang = english ? "en" : "zh";
        String title = article == null ? sectionTitle(path, english) : articleTitle(article, english);
        String description = english ? DESCRIPTION_EN : DESCRIPTION_ZH;
        // 分享链接时爬虫读取首屏 HTML，关于页单独介绍作者。
        if ("/about".equals(path)) {
            description = english
                    ? "A little about ease2K, university life, programming and motorsport."
                    : "我是 ease2K。这里写我的大学生活、编程经历和赛车爱好。";
        }
        String summary = "";
        if (article != null) {
            summary = english && !article.enSummary().isBlank() ? article.enSummary() : article.summary();
            String trimmed = summary.strip();
            if (!trimmed.isEmpty() && !"-".equals(trimmed) && !"—".equals(trimmed)) {
                description = summary;
            }
        }

        String canonical = site.origin() + (article == null ? path : "/entry/" + article.id());
        String fullTitle = title + " · eAs1nGG-_-";
        StringBuilder head = new StringBuilder();
        head.append("<meta name=\"description\" content=\"").append(escaped(description)).append("\">")
                .append("<link rel=\"canonical\" href=\"").append(escaped(canonical)).append("\">")
                .append(meta("og:title", fullTitle)).append(meta("og:description", description))
                .append(meta("og:url", canonical)).append(meta("og:type", article == null ? "website" : "article"));
        // 分享预览使用绝对地址和 PNG，便于外部平台抓取。
        head.append(meta("og:image", site.origin() + "/share-card.png?v=e-code"))
                .append(meta("og:image:width", "1200"))
                .append(meta("og:image:height", "630"))
                .append("<meta name=\"twitter:card\" content=\"summary_large_image\">");
        if (article != null) {
            head.append("<script type=\"application/ld+json\">").append(json(Map.of(
                    "@context", "https://schema.org", "@type", "BlogPosting",
                    "headline", title, "description", description, "mainEntityOfPage", canonical,
                    "datePublished", article.date(), "dateModified",
                    article.modifiedAt() == null ? article.date() : article.modifiedAt()
            ))).append("</script>");
        }

        String initial = "<script id=\"blog-bootstrap\" type=\"application/json\">"
                + json(new Bootstrap(new InitialData(articles.list(), true), article, lang, owner.enabled())) + "</script>";
        String body = "<div id=\"root\">" + initialContent(path, article, title, summary, english) + "</div>" + initial;
        String document = site.production() ? template.replace(NOINDEX, "") : template;
        return document
                .replace("<html lang=\"zh-CN\">", "<html lang=\"" + (english ? "en" : "zh-CN") + "\">")
                .replace(TEMPLATE_TITLE, "<title>" + escaped(fullTitle) + "</title>")
                .replace("</head>", head + "</head>")
                .replace(ROOT, body);
    }

    /**
     * 按页面类型生成首屏主体。
     * @param path 页面路径
     * @param article 文章数据
     * @param title 页面标题
     * @param summary 摘要
     * @param english 是否优先英文
     * @return 正文或列表片段
     */
    private String initialContent(String path, Article article, String title, String summary, boolean english) {
        if (article != null) {
            BodyKey key = new BodyKey(article.id(), english && !article.enBody().isBlank());
            String text = key.english() ? article.enBody() : article.body();
            // 同一地址重新发布后以新正文重建缓存。
            String body = renderedBodies.asMap().compute(key, (unused, cached) -> cached != null && cached.source().equals(text)
                    ? cached : new RenderedBody(text, html.render(markdown.parse(text.replaceFirst("^# [^\\r\\n]+\\R+", ""))))).html();
            return "<main class=\"wrap main-layout\"><article class=\"detail\"><h1>" + escaped(title) + "</h1>"
                    + (!summary.isBlank() ? "<p class=\"detail-summary\">" + escaped(summary) + "</p>" : "")
                    + "<div class=\"prose\">" + body + "</div></article></main>";
        }
        boolean home = "/".equals(path);
        boolean projects = "/projects".equals(path);
        if (home || projects || "/articles".equals(path)) {
            StringBuilder links = new StringBuilder();
            var entries = articles.articlesForFeed().stream();
            // 首屏和客户端使用同一更新时间，首页同时收录文章、日常与项目手记。
            if (projects) entries = entries.filter(entry -> "project".equals(entry.kind()));
            if (home || projects) {
                entries = entries.sorted(Comparator.comparing((Article entry) ->
                        ArticleDates.parse(entry.modifiedAt() == null ? entry.date() : entry.modifiedAt()).toInstant()).reversed());
            }
            entries.limit(home ? 7 : 8).forEach(entry -> links.append("<li><a href=\"/entry/")
                    .append(entry.id()).append("\">").append(escaped(articleTitle(entry, english))).append("</a></li>"));
            return "<main class=\"wrap\"><h1>" + escaped(title) + "</h1><ul>" + links + "</ul></main>";
        }
        return "";
    }

    /**
     * 转义内嵌脚本数据。
     * @param value 待编码数据
     * @return 安全的JSON文本
     */
    private String json(Object value) {
        // 脚本数据内的尖括号使用 JSON 转义，避免内容提前结束 script 元素。
        return mapper.writeValueAsString(value).replace("<", "\\u003c");
    }

    /**
     * 生成页面元数据。
     * @param property 元数据属性
     * @param value 待编码数据
     * @return 转义后的标签
     */
    private static String meta(String property, String value) {
        return "<meta property=\"" + property + "\" content=\"" + escaped(value) + "\">";
    }

    /**
     * 选择文章标题。
     * @param article 文章数据
     * @param english 是否优先英文
     * @return 展示标题
     */
    private static String articleTitle(Article article, boolean english) {
        return english && !article.enTitle().isBlank() ? article.enTitle() : article.title();
    }

    /**
     * 根据路径选择栏目。
     * @param path 页面路径
     * @param english 是否优先英文
     * @return 栏目标题
     */
    private static String sectionTitle(String path, boolean english) {
        return switch (path) {
            case "/daily" -> english ? "Journal" : "日常";
            case "/articles" -> english ? "Archive" : "文章归档";
            case "/cpp", "/java", "/mysql", "/html", "/css", "/javascript", "/algorithms" ->
                    english ? "Writing" : "文章";
            case "/projects" -> english ? "Project notes" : "项目手记";
            case "/about" -> english ? "About" : "关于我";
            case "/subscribe" -> english ? "Subscribe" : "订阅更新";
            case "/changelog" -> english ? "Changelog" : "更新日志";
            default -> {
                if (path.startsWith("/competitions") || path.startsWith("/award/"))
                    yield english ? "Algorithms" : "算法笔记";
                yield english ? "Personal notes" : "个人手记";
            }
        };
    }

    /**
     * 转义HTML特殊字符。
     * @param value 待编码数据
     * @return 安全文本
     */
    private static String escaped(String value) {
        return HtmlUtils.htmlEscape(value);
    }

    /**
     * 按估算权重创建正文缓存。
     * @param maxBytes 缓存预算字节数
     * @return 有界缓存
     * @throws IllegalArgumentException 缓存预算为负数
     */
    static Cache<BodyKey, RenderedBody> bodyCache(long maxBytes) {
        // 按每字符两字节外加固定开销估算，先提升为 long 避免大文本溢出。
        return Caffeine.newBuilder().maximumWeight(maxBytes)
                .weigher((BodyKey key, RenderedBody body) -> (int) Math.min(Integer.MAX_VALUE,
                        192L + 2L * ((long) key.id().length() + body.source().length() + body.html().length())))
                .build();
    }

    /**
     * 按文章和实际正文语言隔离缓存。
     * @param id 文章标识
     * @param english 是否优先英文
     */
    record BodyKey(String id, boolean english) {
    }

    /**
     * 保留原文判断同一标识是否重新发布。
     * @param source 原始正文
     * @param html 渲染正文
     */
    record RenderedBody(String source, String html) {
    }

    /**
     * 保存首屏初始化参数。
     * @param initialData 初始列表
     * @param initialEntry 详情文章
     * @param initialLang 初始语言
     * @param ownerEnabled 工作台是否启用
     */
    private record Bootstrap(InitialData initialData, Article initialEntry, String initialLang, boolean ownerEnabled) {
    }

    /**
     * 记录首屏列表状态。
     * @param entries 文章列表
     * @param ready 列表是否就绪
     */
    private record InitialData(List<ObjectNode> entries, boolean ready) {
    }
}
