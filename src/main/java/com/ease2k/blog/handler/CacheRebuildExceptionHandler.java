package com.ease2k.blog.handler;

import com.ease2k.blog.exception.CacheRebuildException;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

import java.util.Map;

/**
 * 仅处理公开缓存暂不可用的情况。
 */
@RestControllerAdvice
public class CacheRebuildExceptionHandler {
    /**
     * 沿用公开接口的错误字段，禁止中间节点缓存临时故障。
     * @param error 重建失败或退避异常
     * @return 不含内部异常详情的临时不可用响应
     */
    @ExceptionHandler(CacheRebuildException.class)
    public ResponseEntity<Map<String, String>> unavailable(CacheRebuildException error) {
        return ResponseEntity.status(503).header("Cache-Control", "no-store").body(Map.of("error", error.getMessage()));
    }
}
