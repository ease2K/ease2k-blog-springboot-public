package com.ease2k.blog.owner;

import com.zaxxer.hikari.HikariConfig;
import com.zaxxer.hikari.HikariDataSource;
import jakarta.annotation.PreDestroy;
import org.apache.ibatis.mapping.Environment;
import org.apache.ibatis.session.Configuration;
import org.apache.ibatis.session.LocalCacheScope;
import org.apache.ibatis.session.SqlSessionFactoryBuilder;
import org.mybatis.spring.SqlSessionTemplate;
import org.mybatis.spring.transaction.SpringManagedTransactionFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DataSourceTransactionManager;
import org.springframework.jdbc.datasource.init.ResourceDatabasePopulator;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.attribute.PosixFilePermissions;
import java.util.concurrent.atomic.AtomicLong;
import java.util.function.Supplier;

/**
 * 管理工作台连接和公开版本。
 */
@Repository
public class OwnerDatabase {

    private static final String WRITE_LOCK = "SELECT pg_advisory_xact_lock(hashtext('ease2k-blog-owner'))";

    private final Path directory;
    private final HikariDataSource source;
    private final JdbcTemplate jdbc;
    private final SqlSessionTemplate sqlSession;
    private final TransactionTemplate transactions;
    private final TransactionTemplate reads;

    /**
     * 通知后台按最新公开版本预热。
     */
    public record PublicContentChanged() {
    }

    private final ApplicationEventPublisher events;
    // 只在公开写事务提交后推进，草稿和会话不影响公开缓存。
    private final AtomicLong publicVersion = new AtomicLong();

    /**
     * 初始化工作台，目录为空时禁用数据库。
     * @param configured 工作台目录
     * @param url 数据库地址
     * @param username 数据库用户名
     * @param password 数据库密码
     * @param events 应用事件发布器
     * @throws IOException 工作台目录创建失败
     * @throws IllegalArgumentException 启用工作台但数据库配置无效
     */
    public OwnerDatabase(@Value("${blog.editor-directory:}") String configured,
                         @Value("${blog.database.url:}") String url,
                         @Value("${blog.database.username:}") String username,
                         @Value("${blog.database.password:}") String password,
                         ApplicationEventPublisher events) throws IOException {
        this.events = events;
        if (configured.isBlank()) {
            directory = null;
            source = null;
            jdbc = null;
            sqlSession = null;
            transactions = null;
            reads = null;
            return;
        }
        if (!url.startsWith("jdbc:postgresql:") || username.isBlank()) {
            throw new IllegalArgumentException("启用站主工作台时，请配置 BLOG_DATABASE_URL 与 BLOG_DATABASE_USERNAME。");
        }
        directory = Path.of(configured).toAbsolutePath().normalize();
        // 数据目录包含草稿和认证材料，首次启动时使用私有目录权限。
        Files.createDirectories(directory.resolve("media"),
                PosixFilePermissions.asFileAttribute(PosixFilePermissions.fromString("rwx------")));

        HikariConfig config = new HikariConfig();
        config.setJdbcUrl(url);
        config.setUsername(username);
        config.setPassword(password);
        config.setMaximumPoolSize(8);
        config.setMinimumIdle(0);
        config.setConnectionTimeout(5000);
        source = new HikariDataSource(config);
        jdbc = new JdbcTemplate(source);
        DataSourceTransactionManager manager = new DataSourceTransactionManager(source);
        transactions = new TransactionTemplate(manager);
        transactions.setIsolationLevel(TransactionDefinition.ISOLATION_READ_COMMITTED);
        reads = new TransactionTemplate(manager);
        reads.setReadOnly(true);
        reads.setIsolationLevel(TransactionDefinition.ISOLATION_REPEATABLE_READ);

        try {
            transactions.executeWithoutResult(status ->
                    new ResourceDatabasePopulator(new ClassPathResource("db/owner-schema.sql")).execute(source));

            // Mapper 与 Spring 事务使用同一个数据源，才能共用事务中的连接。
            Environment environment = new Environment("owner", new SpringManagedTransactionFactory(), source);
            Configuration mappings = new Configuration(environment);
            mappings.setMapUnderscoreToCamelCase(true);
            mappings.setArgNameBasedConstructorAutoMapping(true);
            mappings.setLocalCacheScope(LocalCacheScope.STATEMENT);
            mappings.addMapper(OwnerEntryMapper.class);
            mappings.addMapper(OwnerSeriesMapper.class);
            mappings.addMapper(OwnerMediaMapper.class);
            mappings.addMapper(OwnerSessionMapper.class);
            sqlSession = new SqlSessionTemplate(new SqlSessionFactoryBuilder().build(mappings));
        } catch (RuntimeException error) {
            source.close();
            throw error;
        }
    }

    @PreDestroy
    /**
     * 释放连接池。
     */
    void close() {
        if (source != null) source.close();
    }

    /**
     * 判断工作台状态。
     * @return 是否启用
     */
    public boolean enabled() {
        return directory != null;
    }

    /**
     * 获取工作台目录。
     * @return 数据目录，未启用时为空
     */
    public Path directory() {
        return directory;
    }

    /**
     * 读取本进程公开版本。
     * @return 当前版本号
     */
    public long publicVersion() {
        return publicVersion.get();
    }

    /**
     * 获取映射器。
     * @param <T> 映射接口类型
     * @param type 映射接口类型
     * @return 映射实例，未启用时为空
     */
    <T> T mapper(Class<T> type) {
        return enabled() ? sqlSession.getMapper(type) : null;
    }

    /**
     * 在可重复读事务内查询。
     * @param <T> 操作结果类型
     * @param action 事务操作
     * @return 查询结果
     */
    <T> T read(Supplier<T> action) {
        return reads.execute(status -> action.get());
    }

    /**
     * 串行写入，公开内容提交后通知预热。
     * @param <T> 操作结果类型
     * @param changesPublicContent 是否影响公开内容
     * @param action 事务操作
     * @return 写入结果
     */
    <T> T transaction(boolean changesPublicContent, Supplier<T> action) {
        T result = transactions.execute(status -> {
            // 先排队再读取版本，避免两个写事务同时通过版本检查。
            jdbc.execute(WRITE_LOCK);
            return action.get();
        });
        // 草稿和会话变化无需重建公开缓存。先推进版本，再通知后台读取。
        if (changesPublicContent) {
            publicVersion.incrementAndGet();
            events.publishEvent(new PublicContentChanged());
        }
        return result;
    }
}
