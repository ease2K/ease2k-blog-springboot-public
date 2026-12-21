import { projectLight } from "@/lib/motion";
import { ArrowDown, ArrowRight, ArrowUpRight } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import BeijingClock from "@/components/beijing-clock";
import TechStack from "@/components/tech-stack";
import type { EntrySummary } from "@/lib/content";

type Lang = "zh" | "en";

// 站内返回首页时不重播标题入场。
let coverSeen = false;

export default function HomeOverview({ projects, lang, link, continueReading }: { projects: EntrySummary[]; lang: Lang; link: (href: string, children: ReactNode, className?: string) => ReactNode; continueReading: ReactNode }) {
    const [arrive] = useState(!coverSeen);
    useEffect(() => { coverSeen = true; }, []);
    const t = (zh: string, en: string) => lang === "zh" ? zh : en;
    const title = (entry: EntrySummary) => lang === "en" && entry.enTitle ? entry.enTitle : entry.title;
    const summary = (entry: EntrySummary) => lang === "en" && entry.enSummary ? entry.enSummary : entry.summary;
    // 同时展示当前项目和两个独立版的开发记录。
    const featured = [...projects].sort((a, b) => Number(!!b.featured) - Number(!!a.featured)).slice(0, 4);

    return <>
        <section className="journal-cover" data-arrive={arrive || undefined}>
            <div className="journal-landscape" aria-hidden="true" />
            <div className="wrap journal-cover-inner">
                <h1><span className="journal-cover-name">{t("eAs1nGG-_-", "eAs1nGG-_-'s")}</span>{t(" 的个人博客", " personal blog")}</h1>
                {/* 首页概括专业背景与开发方向，具体工具放在下方技术栈。 */}
                <p>{t("我是 ease2K，专业为计算机科学与技术，专注于 Java 后端与 AI 全栈开发。我曾使用 C++ 参加算法竞赛，目前主要关注软件工程、系统设计与人工智能在软件开发中的应用。本博客记录我的技术实践、项目经验与个人思考。", "I’m ease2K. My background is in computer science and technology. I focus on Java backend and AI full-stack development. I used to compete in programming contests using C++. My current interests include software engineering, system design and the use of AI in development. I write about my projects, engineering decisions and lessons learned.")}</p>
                <div className="journal-cover-links">
                    {link("/projects", <>{t("项目记录", "Project notes")}<ArrowRight size={16} aria-hidden="true" /></>, "journal-feature-link")}
                    <a className="journal-stack-link" href="#tech-stack">{t("技术栈", "Tech stack")}<ArrowDown size={15} aria-hidden="true" /></a>
                </div>
                <BeijingClock lang={lang} />
            </div>
        </section>
        <div className="wrap journal-home-body">
            {continueReading}
            <div className="journal-home-columns">
                {!!featured.length && <section className="journal-featured">
                    <div className="journal-section-title"><h2>{t("精选阅读", "Selected reading")}</h2>{link("/projects", <>{t("全部项目", "All projects")}<ArrowUpRight size={14} aria-hidden="true" /></>, "journal-index-link")}</div>
                    {featured.map(entry => <article key={entry.id} onPointerMove={projectLight} className="journal-featured-entry" data-entry={entry.id}>
                        <h3>{link("/entry/" + entry.id, title(entry))}</h3>
                        {summary(entry) && <p>{summary(entry)}</p>}
                        {lang === "en" && entry.hasEnglishBody === false && <small className="journal-entry-language">Full text in Chinese</small>}
                    </article>)}
                </section>}
                <TechStack lang={lang} />
            </div>
        </div>
    </>;
}
