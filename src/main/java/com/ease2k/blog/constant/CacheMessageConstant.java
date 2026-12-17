package com.ease2k.blog.constant;

/**
 * 对外统一隐藏缓存重建的底层错误。
 */
public final class CacheMessageConstant {
    // 数据未确认公开时不能回退到旧内容。
    public static final String UNAVAILABLE = "公开内容暂时不可用，请稍后重试";

    /**
     * 禁止实例化常量类。
     */
    private CacheMessageConstant() {
    }
}
