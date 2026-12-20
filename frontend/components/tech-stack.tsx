// 首页与关于页共用本地徽章，技术名称和文件名成对维护。
const groups = [
    {
        zh: "编程语言", en: "Languages",
        badges: [
            ["Java", "java"],
            ["C++", "cplusplus"],
            ["TypeScript", "typescript"],
            ["JavaScript", "javascript"],
            ["Python", "python"],
            ["Lua", "lua"],
        ],
    },
    {
        zh: "后端开发", en: "Backend",
        badges: [
            ["Spring Boot", "springboot"],
            ["Spring MVC", "spring"],
            ["MyBatis", "mybatis"],
            ["MyBatis-Plus", "mybatis-plus"],
            ["Spring Security", "springsecurity"],
        ],
    },
    {
        zh: "数据库与缓存", en: "Data & caching",
        badges: [
            ["MySQL", "mysql"],
            ["PostgreSQL", "postgresql"],
            ["SQLite", "sqlite"],
            ["Redis", "redis"],
            ["Redisson", "redisson"],
            ["Caffeine", "caffeine"],
        ],
    },
    {
        zh: "消息与通信", en: "Messaging",
        badges: [
            ["RabbitMQ", "rabbitmq"],
            ["Apache Kafka", "apachekafka"],
            ["Redis Streams", "redisstreams"],
            ["WebSocket", "websocket"],
        ],
    },
    {
        zh: "前端开发", en: "Frontend",
        badges: [
            ["HTML", "html5"],
            ["CSS", "css"],
            ["React", "react"],
            ["Vue.js", "vuedotjs"],
            ["Vite", "vite"],
            ["Tailwind CSS", "tailwindcss"],
        ],
    },
    {
        zh: "跨端开发", en: "Cross-platform",
        badges: [
            ["Taro", "taro"],
            ["uni-app", "uni-app"],
            ["WeChat", "wechat"],
        ],
    },
    {
        zh: "部署与运维", en: "Deployment & operations",
        badges: [
            ["Linux", "linux"],
            ["Docker", "docker"],
            ["Nginx", "nginx"],
            ["GitHub Actions", "githubactions"],
        ],
    },
] as const;

export default function TechStack({ lang }: { lang: "zh" | "en" }) {
    const t = (zh: string, en: string) => lang === "zh" ? zh : en;
    return <section className="journal-tech-stack" id="tech-stack">
        <div className="journal-section-title"><h2>{t("技术栈", "Tech stack")}</h2></div>
        {groups.map(group => <div className="journal-stack-group" key={group.en}>
            <h3>{group[lang]}</h3>
            <ul aria-label={group[lang]}>{group.badges.map(([tool, file]) => {
                const label = tool === "WeChat" ? t("微信小程序", "WeChat Mini Programs") : tool;
                return <li key={file}>
                    <img src={`/brands/tech/${file}.svg`} alt={label} width={96} height={26} />
                </li>;
            })}</ul>
        </div>)}
    </section>;
}
