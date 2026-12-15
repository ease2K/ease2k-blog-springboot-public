import { ArrowDown, ArrowRight, ArrowUpRight } from "lucide-react";
import type { ReactNode } from "react";
import BeijingClock from "@/components/beijing-clock";
import TechStack from "@/components/tech-stack";
import type { EntrySummary } from "@/lib/content";

type Lang = "zh" | "en";

export default function HomeOverview({ projects, lang, link, continueReading }: { projects: EntrySummary[]; lang: Lang; link: (href: string, children: ReactNode, className?: string) => ReactNode; continueReading: ReactNode }) {
    const t = (zh: string, en: string) => lang === "zh" ? zh : en;
    const title = (entry: EntrySummary) => lang === "en" && entry.enTitle ? entry.enTitle : entry.title;
    const summary = (entry: EntrySummary) => lang === "en" && entry.enSummary ? entry.enSummary : entry.summary;
    const featured = [...projects].sort((a, b) => Number(!!b.featured) - Number(!!a.featured)).slice(0, 3);

    return <>
        <section className="journal-cover">
            <div className="journal-landscape" aria-hidden="true" />
            <div className="wrap journal-cover-inner">
                <h1><span className="journal-cover-name">{t("eAs1nGG-_-", "eAs1nGG-_-'s")}</span>{t(" 的个人博客", " personal blog")}</h1>
                {/* 首页概括当前方向，具体工具放在下方技术栈。 */}
                <p>{t("我在华中农业大学读计算机科学与技术，专注于 Java 后端和 AI 辅助全栈开发。以前用 C++ 打算法竞赛，现在喜欢把自己的想法做成能用的产品。这里记录我的开发实践和日常生活。", "I study computer science at Huazhong Agricultural University and focus on Java backend and AI-assisted full-stack development. I used to compete in programming contests with C++. These days I build apps and write about what I learn along the way.")}</p>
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
                    {featured.map(entry => <article key={entry.id} className="journal-featured-entry" data-entry={entry.id}>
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
