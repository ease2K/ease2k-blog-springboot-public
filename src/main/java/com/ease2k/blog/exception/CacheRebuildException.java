package com.ease2k.blog.exception;

import com.ease2k.blog.constant.CacheMessageConstant;

/**
 * 公开缓存暂时无法重建的系统异常。
 */
public final class CacheRebuildException extends RuntimeException {
    /**
     * 保留首次失败原因，退避期间避免反复生成堆栈。
     * @param cause 本次重建错误，退避时为空
     */
    public CacheRebuildException(Throwable cause) {
        super(CacheMessageConstant.UNAVAILABLE, cause, false, cause != null);
    }
}
