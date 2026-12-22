import { projectLight } from "@/lib/motion";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import BeijingClock from "@/components/beijing-clock";
import { updateTime, type EntrySummary } from "@/lib/content";

type Lang = "zh" | "en";

// 站内返回首页时不重播标题入场。
let coverSeen = false;

export default function HomeOverview({ picks, recent, lang, link, continueReading }: { picks: EntrySummary[]; recent: EntrySummary[]; lang: Lang; link: (href: string, children: ReactNode, className?: string) => ReactNode; continueReading: ReactNode }) {
    const [arrive] = useState(!coverSeen);
    useEffect(() => { coverSeen = true; }, []);
    const t = (zh: string, en: string) => lang === "zh" ? zh : en;
    const title = (entry: EntrySummary) => lang === "en" && entry.enTitle ? entry.enTitle : entry.title;
    const summary = (entry: EntrySummary) => lang === "en" && entry.enSummary ? entry.enSummary : entry.summary;
    return <>
        <section className="journal-cover" data-arrive={arrive || undefined}>
            <div className="journal-landscape" aria-hidden="true" />
            <div className="wrap journal-cover-inner">
                <h1><span className="journal-cover-name">{t("eAs1nGG-_-", "eAs1nGG-_-'s")}</span><span className="journal-cover-suffix">{t(" 的个人博客", " personal blog")}</span></h1>
                <p>{t("你好，我是 ease2K。这里写代码里的难题，也记下大学生活和赛场上的小事。", "Hi, I’m ease2K. I write about problems in my code, campus life and days spent competing.")}</p>
                <div className="journal-cover-links">
                    {link("/articles", <>{t("文章归档", "Archive")}<ArrowRight size={16} aria-hidden="true" /></>, "journal-feature-link")}
                    {link("/daily", t("日常随笔", "Journal"), "journal-stack-link")}
                </div>
                <BeijingClock lang={lang} />
            </div>
        </section>
        <div className="wrap journal-home-body">
            {continueReading}
            <div className="journal-home-columns">
                {!!recent.length && <section className="journal-recent">
                    <div className="journal-section-title"><h2>{t("最近更新", "Recent updates")}</h2>{link("/projects", t("项目手记", "Project notes"), "journal-index-link")}</div>
                    {recent.map(entry => <article key={entry.id}>
                        <time dateTime={updateTime(entry)}>{new Date(updateTime(entry)).toLocaleDateString("sv-SE", { timeZone: "Asia/Shanghai" })}</time>
                        <small>{entry.kind === "daily" ? t("日常", "Journal") : entry.kind === "project" ? t("项目手记", "Project notes") : t("文章", "Writing")}</small>
                        {link("/entry/" + entry.id, title(entry))}
                    </article>)}
                </section>}
                {!!picks.length && <section className="journal-featured">
                    <div className="journal-section-title"><h2>{t("文章选读", "Selected writing")}</h2>{link("/articles", <>{t("全部文章", "All writing")}<ArrowUpRight size={14} aria-hidden="true" /></>, "journal-index-link")}</div>
                    {picks.map(entry => <article key={entry.id} onPointerMove={projectLight} className="journal-featured-entry" data-entry={entry.id}>
                        <h3>{link("/entry/" + entry.id, title(entry))}</h3>
                        {summary(entry) && <p>{summary(entry)}</p>}
                        {lang === "en" && entry.hasEnglishBody === false && <small className="journal-entry-language">Full text in Chinese</small>}
                    </article>)}
                </section>}
            </div>
        </div>
    </>;
}
