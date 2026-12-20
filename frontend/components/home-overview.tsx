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
                {/* 首屏从项目中的具体问题引出下方手记。 */}
                <p>{t("我是 ease2K，在华中农业大学读计算机科学与技术，主要写 Java 后端。最近在做 ease2k-Life，把探店和点餐连起来。换一家店，购物袋里的菜去哪了？撤回一篇文章，搜索还能找到它吗？我把这些问题和调试过程写在这里。", "I’m ease2K, a computer science student at Huazhong Agricultural University. I write Java backends and build ease2k-Life, which connects restaurant reviews with ordering. What happens to your cart when you switch stores? Can search still find a post after I take it down? These notes follow the code behind those questions.")}</p>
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
