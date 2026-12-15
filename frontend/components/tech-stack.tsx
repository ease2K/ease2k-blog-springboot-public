export default function TechStack({ lang }: { lang: "zh" | "en" }) {
    const t = (zh: string, en: string) => lang === "zh" ? zh : en;
    // 个人技术栈按用途展示，具体版本留给项目文档。
    const stack = [
        { name: t("编程语言", "Languages"), tools: ["Java", "C++", "JavaScript", "TypeScript", "SQL"] },
        { name: t("后端开发", "Backend"), tools: ["Spring Boot", "Spring MVC", "MyBatis", "Spring JDBC", "WebSocket", "JWT"] },
        { name: t("前端开发", "Frontend"), tools: ["HTML", "CSS", "React", "Vue", "Vite"] },
        { name: t("跨端开发", "Cross-platform"), tools: ["Taro", "uni-app", t("微信小程序", "WeChat Mini Programs")] },
        { name: t("数据库", "Databases"), tools: ["MySQL", "PostgreSQL", "SQLite"] },
        { name: t("缓存", "Caching"), tools: ["Redis"] },
        { name: t("构建与部署", "Build and deployment"), tools: ["Maven", "Nginx", "Git"] },
        { name: t("AI 辅助开发", "AI-assisted development"), tools: ["Codex"] },
    ];

    return <section className="journal-tech-stack" id="tech-stack">
        <div className="journal-section-title"><h2>{t("技术栈", "Tech stack")}</h2></div>
        {stack.map(group => <div className="journal-stack-group" key={group.name}>
            <h3>{group.name}</h3>
            <ul aria-label={group.name}>{group.tools.map(tool => <li key={tool}>{tool}</li>)}</ul>
        </div>)}
    </section>;
}
