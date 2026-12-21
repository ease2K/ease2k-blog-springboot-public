package com.ease2k.blog.config;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;

@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
public class ResponseHeadersFilter extends OncePerRequestFilter {

    private static final String CONTENT_POLICY = "default-src 'self'; script-src 'self' 'unsafe-inline'; "
            + "style-src 'self' 'unsafe-inline'; img-src 'self' https: data:; font-src 'self'; "
            + "connect-src 'self'; frame-src 'self' about:; frame-ancestors 'none'; object-src 'none'; base-uri 'none'";

    /**
     * 设置响应安全标头，并在业务处理前拒绝具名爬虫。
     *
     * @param request HTTP 请求
     * @param response HTTP 响应
     * @param chain 后续过滤器链
     * @throws ServletException 后续处理发生 Servlet 异常
     * @throws IOException 响应写入或后续请求处理失败
     */
    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        response.setHeader("X-Content-Type-Options", "nosniff");
        response.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
        response.setHeader("Content-Security-Policy", CONTENT_POLICY);
        // 拒绝的数据请求不进入应用业务处理，robots.txt 仍可正常访问。
        String path = request.getRequestURI().substring(request.getContextPath().length());
        if (AnthropicCrawlerPolicy.blocksRequest(request.getHeader("User-Agent"), path)) {
            response.setHeader("Cache-Control", "no-store");
            response.setStatus(HttpServletResponse.SC_FORBIDDEN);
            return;
        }
        chain.doFilter(request, response);
    }
}
