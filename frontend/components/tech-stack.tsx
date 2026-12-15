import { Blocks, Cable, Coffee, Database, DatabaseZap, Layers, Network, type LucideIcon } from "lucide-react";

// 品牌图标随站点发布，缺少专属标志的技术使用功能图标。
const icons: Record<string, string | LucideIcon> = {
    Java: Coffee, "C++": "cplusplus", JavaScript: "javascript", TypeScript: "typescript", SQL: Database,
    "Spring Boot": "springboot", "Spring MVC": "spring", MyBatis: Network, "Spring JDBC": DatabaseZap,
    WebSocket: Cable, JWT: "jsonwebtokens", HTML: "html5", CSS: "css", React: "react", Vue: "vuedotjs",
    Vite: "vite", Taro: Layers, "uni-app": Blocks, WeChat: "wechat", MySQL: "mysql", PostgreSQL: "postgresql",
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
        { name: t("构建与部署", "Build and deployment"), tools: ["Maven", "Nginx", "Git"] },
        { name: t("AI 开发工具", "AI development tools"), tools: ["Codex"] },
    ];

    return <section className="journal-tech-stack" id="tech-stack">
        <div className="journal-section-title"><h2>{t("技术栈", "Tech stack")}</h2></div>
        {stack.map(group => <div className="journal-stack-group" key={group.name}>
            <h3>{group.name}</h3>
            <ul aria-label={group.name}>{group.tools.map(tool => {
                const Icon = icons[tool];
                const label = tool === "WeChat" ? t("微信小程序", "WeChat Mini Programs") : tool;
                return <li key={tool} tabIndex={0}>
                    {typeof Icon === "string"
                        ? <img src={`/brands/tech/${Icon}.svg`} alt="" width={28} height={28} />
                        : <Icon size={28} aria-hidden="true" />}
                    <span>{label}</span>
                </li>;
            })}</ul>
        </div>)}
    </section>;
}
