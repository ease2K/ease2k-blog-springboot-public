package com.ease2k.blog.config;

import java.util.List;
import java.util.Locale;

/**
 * 集中维护 Anthropic 爬虫及托管代理浏览器的访问规则。
 */
public final class AnthropicCrawlerPolicy {

    private static final List<String> AGENTS = List.of(
            "ClaudeBot", "Claude-User", "Claude-SearchBot", "Claude-Agent", "Claude-Web", "anthropic-ai");

    /**
     * 工具类无需实例化。
     */
    private AnthropicCrawlerPolicy() {
    }

    /**
     * 生成具名机器人规则，保留 robots.txt 本身供机器人读取。
     *
     * @return robots.txt 中的禁止抓取规则
     */
    public static String robotsRules() {
        return "User-agent: " + String.join("\nUser-agent: ", AGENTS) + "\nDisallow: /\n\n";
    }

    /**
     * 判断请求是否声明为受限的 Anthropic 爬虫或代理浏览器。
     *
     * @param userAgent 请求的 User-Agent 标头
     * @param path 应用内请求路径
     * @return 应拒绝请求时为 true
     */
    public static boolean blocksRequest(String userAgent, String path) {
        if (userAgent == null || "/robots.txt".equals(path)) {
            return false;
        }
        String normalized = userAgent.toLowerCase(Locale.ROOT);
        return AGENTS.stream().anyMatch(agent -> normalized.contains(agent.toLowerCase(Locale.ROOT)));
    }
}
