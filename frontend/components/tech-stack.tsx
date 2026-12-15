// 首页与关于页共用本地徽章，尺寸沿用 GitHub 个人主页。
const badges: Record<string, string> = {
    Java: "java", "C++": "cplusplus", JavaScript: "javascript", TypeScript: "typescript", SQL: "sql",
    "Spring Boot": "springboot", "Spring MVC": "spring", MyBatis: "mybatis", "Spring JDBC": "spring-jdbc",
    WebSocket: "websocket", JWT: "jsonwebtokens", HTML: "html5", CSS: "css", React: "react", Vue: "vuedotjs",
    Vite: "vite", Taro: "taro", "uni-app": "uni-app", WeChat: "wechat", MySQL: "mysql", PostgreSQL: "postgresql",
    RabbitMQ: "rabbitmq", "Apache Kafka": "apachekafka",
    SQLite: "sqlite", Redis: "redis", Maven: "apachemaven", Nginx: "nginx", Git: "git", Codex: "openai",
};

export default function TechStack({ lang }: { lang: "zh" | "en" }) {
    const t = (zh: string, en: string) => lang === "zh" ? zh : en;
    // 个人技术栈按用途展示，具体版本留给项目文档。
    const stack = [
        { name: t("编程语言", "Languages"), tools: ["Java", "C++", "JavaScript", "TypeScript", "SQL"] },
        { name: t("后端开发", "Backend"), tools: ["Spring Boot", "Spring MVC", "MyBatis", "Spring JDBC", "WebSocket", "JWT"] },
        { name: t("前端开发", "Frontend"), tools: ["HTML", "CSS", "React", "Vue", "Vite"] },
        { name: t("跨端开发", "Cross-platform"), tools: ["Taro", "uni-app", "WeChat"] },
        { name: t("数据库", "Databases"), tools: ["MySQL", "PostgreSQL", "SQLite"] },
        { name: t("缓存", "Caching"), tools: ["Redis"] },
        // 将消息中间件与缓存分组展示。
        { name: t("消息队列", "Messaging"), tools: ["RabbitMQ", "Apache Kafka"] },
        { name: t("构建与部署", "Build and deployment"), tools: ["Maven", "Nginx", "Git"] },
        { name: t("AI 开发工具", "AI development tools"), tools: ["Codex"] },
    ];

    return <section className="journal-tech-stack" id="tech-stack">
        <div className="journal-section-title"><h2>{t("技术栈", "Tech stack")}</h2></div>
        {stack.map(group => <div className="journal-stack-group" key={group.name}>
            <h3>{group.name}</h3>
            <ul aria-label={group.name}>{group.tools.map(tool => {
                const label = tool === "WeChat" ? t("微信小程序", "WeChat Mini Programs") : tool;
                return <li key={tool}>
                    <img src={`/brands/tech/${badges[tool]}.svg`} alt={label} width={96} height={26} />
                </li>;
            })}</ul>
        </div>)}
    </section>;
}
