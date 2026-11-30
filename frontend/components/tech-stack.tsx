export default function TechStack({ lang }: { lang: "zh" | "en" }) {
    const t = (zh: string, en: string) => lang === "zh" ? zh : en;
    const stack = [
        {
            name: t("后端", "Backend"),
            tools: ["Java 27", "Spring Boot 4.1.2", "Spring Framework 7.0.10", "Spring MVC", "Spring JDBC"],
        },
        {
            name: t("数据访问与数据库", "Data access and databases"),
            tools: ["MyBatis 3.5.19", "MyBatis-Spring 4.0.0", "SQLite 3.53.4", "SQLite JDBC 3.53.4.0", "MySQL 26.7.0", "PostgreSQL 18.3"],
        },
        { name: t("缓存", "Caching"), tools: ["Redis 8.12.0"] },
        { name: "Node.js", tools: ["25.8.1"] },
        {
            name: t("前端", "Frontend"),
            tools: ["HTML", "CSS", "JavaScript", "TypeScript 5.9.3", "React 19.2.6", "Vite 8.0.13", "Vue 3.5.24"],
        },
        { name: t("版本控制", "Version control"), tools: ["Git 2.56.1"] },
        { name: t("构建与部署", "Build and deployment"), tools: ["Maven 3.9.16", "Nginx 1.31.8"] },
    ];

    return <section className="journal-tech-stack" id="tech-stack">
        <div className="journal-section-title"><h2>{t("技术栈", "Tech stack")}</h2></div>
        {stack.map(group => <div className="journal-stack-group" key={group.name}>
            <h3>{group.name}</h3>
            <ul aria-label={group.name}>{group.tools.map(tool => <li key={tool}>{tool}</li>)}</ul>
        </div>)}
    </section>;
}
