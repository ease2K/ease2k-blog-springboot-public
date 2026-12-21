package com.ease2k.blog.config;

import com.ease2k.blog.controller.SiteController;
import org.junit.jupiter.api.Test;
import org.springframework.core.env.StandardEnvironment;

import static org.junit.jupiter.api.Assertions.*;

/**
 * 验证爬虫退出声明、访问识别和普通搜索引擎的兼容性。
 */
class AnthropicCrawlerPolicyTest {

    /**
     * 模拟生产与开发站点，确认具名规则和原有通用规则同时存在。
     */
    @Test
    void robotsRulesPreserveSiteIndexingPolicy() {
        var production = new StandardEnvironment();
        production.setActiveProfiles("production");
        String robots = new SiteController(new BlogSite(production, "https://blog.example.com", ""), null).robots();
        for (String agent : new String[]{"ClaudeBot", "Claude-User", "Claude-SearchBot", "Claude-Agent", "Claude-Web", "anthropic-ai"}) {
            assertTrue(robots.contains("User-agent: " + agent + "\n"));
        }
        assertTrue(robots.contains("Disallow: /\n\nUser-agent: *\nDisallow: /api/\nDisallow: /index.html\n"));
        assertTrue(robots.endsWith("Sitemap: https://blog.example.com/sitemap.xml\n"));
        String development = new SiteController(new BlogSite(new StandardEnvironment(), "", ""), null).robots();
        assertTrue(development.endsWith("User-agent: *\nDisallow: /\n"));
    }

    /**
     * 模拟声明不同身份的请求，确认普通访问放行且退出声明始终可读。
     */
    @Test
    void crawlerRequestsAreBlockedExceptRobots() {
        for (String agent : new String[]{"ClaudeBot/1.0", "Claude-User", "Claude-SearchBot", "Mozilla/5.0 Claude-Agent/1.0", "claude-web", "ANTHROPIC-AI"}) {
            assertTrue(AnthropicCrawlerPolicy.blocksRequest(agent, "/articles"));
            assertFalse(AnthropicCrawlerPolicy.blocksRequest(agent, "/robots.txt"));
        }
        assertFalse(AnthropicCrawlerPolicy.blocksRequest("Googlebot/2.1", "/articles"));
        assertFalse(AnthropicCrawlerPolicy.blocksRequest("Mozilla/5.0", "/"));
        assertFalse(AnthropicCrawlerPolicy.blocksRequest(null, "/healthz"));
    }
}
