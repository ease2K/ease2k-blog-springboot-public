import { changeTheme, useIndicator } from "@/lib/motion";
import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { BookOpen, Folder, Trophy, UserRound, Search, Sun, Moon, ArrowUpRight, ChevronDown, ChevronRight, ArrowLeft, Clock3, CalendarDays, Globe2, X, Code2, Palette, Database, Braces, NotebookPen, Coffee, ArrowUp, GraduationCap, Pin, Rss, History } from "lucide-react";
import Body, { preloadBody } from "@/components/article-body";
import HitText from "@/components/hit-text";
import Subscriptions from "@/components/subscriptions";
import { changelogCopy, changelogPath } from "@/lib/changelog-meta";
import { Ratings, Changelog, Playground } from "@/components/page-components";
import atcoderIcon from "@/assets/brands/atcoder.webp?no-inline";
import type { Heading, OutlineHandler } from "@/components/article-toc";
import { profiles, portals, authoredProblems, awards, orderedAwards, sections, technologyTopics, inSection, type Entry, type EntrySummary } from "@/lib/content";
import { excerpt } from "@/lib/writing";
import { tagKey, tagName as translatedTagName } from "@/lib/tags";
import HomeOverview from "@/components/home-overview";
import ProjectCard from "@/components/project-card";
import TechStack from "@/components/tech-stack";
import { RecentReading } from "@/components/reading-progress";
import { useReadingProgress } from "@/lib/reading";
import ArticleCorrection, { ArticleMaintenance } from "@/components/article-maintenance";

const ArticleToc = lazy(() => import("@/components/article-toc"));
const ArticleSearch = lazy(() => import("@/components/article-search"));
const ReadingTools = lazy(() => import("@/components/reading-tools"));

type Lang = "zh" | "en";
export type View = { entries: EntrySummary[]; ready: boolean };
const names: Record<string, [string, string]> = {
    home: ["首页", "Home"], daily: ["日常", "Journal"], articles: ["文章", "Writing"],
    projects: ["项目", "Projects"], competitions: ["竞赛", "Contests"], about: ["关于我", "About"],
    changelog: [changelogCopy.title.zh, changelogCopy.title.en],
    algorithms: ["算法", "Algorithms"], java: ["Java", "Java"], mysql: ["MySQL", "MySQL"], cpp: ["C++", "C++"],
    html: ["HTML", "HTML"], css: ["CSS", "CSS"], javascript: ["JavaScript", "JavaScript"],
};
const sourceRepository = "https://github.com/ease2K/ease2k-blog-springboot-public";
const mainNav = ["home", "articles", "daily", "projects", "competitions"] as const;
const moreNav = [["projects", Folder], ["about", UserRound], ["changelog", History]] as const;
const journalDay = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Shanghai", day: "2-digit" });
const archiveMonth = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Shanghai", year: "numeric", month: "2-digit" });

function PlatformIcon({ platform }: { platform: "codeforces" | "atcoder" | "github" }) {
    return <span className={"platform-icon platform-icon-" + platform} aria-hidden="true">{platform === "github" ? <><img className="platform-day" src="/brands/github-black.svg" width="18" height="18" alt="" /><img className="platform-night" src="/brands/github-white.svg" width="18" height="18" alt="" /></> : <img src={platform === "codeforces" ? "/brands/codeforces.ico" : atcoderIcon} width="18" height="18" alt="" />}</span>;
}

function BrandMark({ className }: { className: string }) {
    // 页眉和头像共用标签页图标，紧邻标志的站名负责提供可访问名称。
    return <img className={"e-mark " + className} src="/favicon.svg?v=e-code" width="256" height="256" alt="" />;
}

function Nickname() {
    return <span className="nickname">eAs1nGG<span className="nickname-suffix">-_-</span></span>;
}

function IconLink({ href, children }: { href: string; children: ReactNode }) {
    return <a className="profile-link" href={href} target="_blank" rel="noopener noreferrer">{children}<ArrowUpRight size={15} /></a>;
}
function awardDate(value: string, lang: Lang) {
    const monthOnly = value.length === 7;
    return new Intl.DateTimeFormat(lang === "zh" ? "zh-CN" : "en-US", { timeZone: "Asia/Shanghai", year: "numeric", month: "long", ...(monthOnly ? {} : { day: "numeric" as const }) }).format(new Date(value + (monthOnly ? "-01" : "") + "T00:00:00+08:00"));
}
function certificateUrl(value?: string) {
    return value ? value + "?v=redacted-20261029-v2" : undefined;
}
function certificateThumbnail(value?: string, width = 480) {
    return value ? certificateUrl(value.replace(/\/([^/]+)\.(?:jpg|png)$/i, "/thumbnails/$1-" + width + ".webp")) : undefined;
}

function entryId(path: string) {
    try { return decodeURIComponent(path.split("/")[2] || ""); } catch { return ""; }
}

export default function Blog({ initialPath = "/", initialData, initialEntry, initialLang = "zh", ownerEnabled = false }: { initialPath?: string; initialData?: View; initialEntry?: Entry; initialLang?: Lang; ownerEnabled?: boolean }) {
    const [lang, setLang] = useState<Lang>(initialLang), [theme, setTheme] = useState("light"), [path, setPath] = useState(initialPath);
    const [preferencesReady, setPreferencesReady] = useState(false);
    const [loading, setLoading] = useState(!initialData), [returnPath, setReturnPath] = useState("");
    const [data, setData] = useState<View>(initialData || { entries: [], ready: false });
    const [readingQuery, setReadingQuery] = useState("");
    const reading = useReadingProgress();
    const [search, setSearch] = useState(""), [tag, setTag] = useState("all"), [month, setMonth] = useState("all");
    const searchDialog = useRef<HTMLDialogElement>(null);
    const navMore = useRef<HTMLDetailsElement>(null);
    const main = useRef<HTMLElement>(null), focusPage = useRef(false), requestId = useRef(0);
    const t = (zh: string, en: string) => lang === "zh" ? zh : en;
    const name = (key: string) => names[key]?.[lang === "zh" ? 0 : 1] || key;
    const tagName = (value: string | undefined) => translatedTagName(value, lang);
    const active = path === "/" ? "home" : path.split("/")[1];
    const isChangelog = path === changelogPath;
    const [details, setDetails] = useState<Record<string, Entry>>(initialEntry ? { [initialEntry.id]: initialEntry } : {});
    const [entryState, setEntryState] = useState({ id: initialData && initialPath.startsWith("/entry/") ? entryId(initialPath) : "", loading: !initialData, failed: false });
    const selected = active === "entry" ? details[entryId(path)] : null;
    const [searchResults, setSearchResults] = useState<EntrySummary[]>([]), [searching, setSearching] = useState(false), [searchFailed, setSearchFailed] = useState(false);
    const [outline, setOutline] = useState<{ entry: string; headings: Heading[]; activeId: string }>({ entry: "", headings: [], activeId: "" });
    const outlineEntry = selected?.id || "";
    const updateOutline = useCallback<OutlineHandler>((headings, activeId) => setOutline({ entry: outlineEntry, headings, activeId }), [outlineEntry]);
    const competitionGroup = active === "competitions" ? path.split("/")[2] || "" : "";
    const competitionGroups: Record<string, [string, string]> = { awards: ["竞赛奖项", "Competition awards"], problems: ["原创题目", "Problems I authored"], tutorials: ["竞赛相关算法", "Competition algorithms"] };
    const validCompetitionGroup = !competitionGroup || Object.hasOwn(competitionGroups, competitionGroup);
    const entrySection = selected?.kind === "daily" ? "daily" : selected?.kind === "project" ? "projects" : selected?.section === "competitions" && returnPath !== "/" ? "competitions" : "articles";
    const backTo = returnPath && !returnPath.startsWith("/series") ? returnPath : "/" + entrySection;
    const activeNav = active === "entry" && selected ? returnPath === "/articles" ? "articles" : entrySection : active === "award" ? "competitions" : ["algorithms", ...technologyTopics.map(topic => topic.toLowerCase()), "cpp"].includes(active) ? "articles" : active;
    const navItems = useIndicator<HTMLDivElement>(activeNav + lang);
    const list = data.entries;
    const title = (e: EntrySummary) => lang === "en" && e.enTitle ? e.enTitle : e.title;
    const summary = (e: EntrySummary) => lang === "en" && e.enSummary ? e.enSummary : e.summary;
    const dates = useMemo(() => {
        const locale = lang === "zh" ? "zh-CN" : "en-US";
        const options = { timeZone: "Asia/Shanghai", year: "numeric", month: "2-digit", day: "2-digit" } as const;
        return {
            day: new Intl.DateTimeFormat(locale, options),
            time: new Intl.DateTimeFormat(locale, { ...options, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }),
            month: new Intl.DateTimeFormat(locale, { timeZone: "Asia/Shanghai", month: "short" }),
        };
    }, [lang]);
    const published = (value: string) => (/[T ]\d{2}:\d{2}/.test(value) ? dates.time : dates.day).format(new Date(value));
    const link = (section: string) => section === "home" ? "/" : "/" + section;
    const load = useCallback(async () => {
        // 每次加载使用新的请求序号，重试时忽略旧请求的结果。
        const id = ++requestId.current;
        setLoading(true);
        try {
            const response = await fetch("/api/index", { cache: "no-store" });
            if (!response.ok) throw new Error();
            const value = await response.json() as View;
            if (!value.ready) throw new Error();
            if (id === requestId.current) setData(value);
        } catch {
            if (id === requestId.current) setData(value => ({ ...value, ready: false }));
        } finally { if (id === requestId.current) setLoading(false); }
    }, []);

    useEffect(() => {
        setReadingQuery(new URLSearchParams(window.location.search).get("q")?.trim().slice(0, 200) || "");
        setTheme(matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
        setPreferencesReady(true);
        setReturnPath(window.history.state?.entryFrom || "");
        const pop = () => { if (navMore.current) navMore.current.open = false; if (new URLSearchParams(window.location.search).get("lang") === "en") setLang("en"); focusPage.current = true; setPath(window.location.pathname); setReadingQuery(new URLSearchParams(window.location.search).get("q")?.trim().slice(0, 200) || ""); setReturnPath(window.history.state?.entryFrom || ""); setTag("all"); setMonth("all"); setSearch(""); searchDialog.current?.close(); };
        const keyboard = (event: KeyboardEvent) => {
            const target = event.target as HTMLElement;
            if (target.isContentEditable) return;
            if ((event.key.toLowerCase() === "k" && (event.metaKey || event.ctrlKey)) || (event.key === "/" && !["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))) { event.preventDefault(); searchDialog.current?.showModal(); }
        };
        const closeOutside = (event: PointerEvent) => {
            if (navMore.current?.open && event.target instanceof Node && !navMore.current.contains(event.target)) navMore.current.open = false;
        };
        window.addEventListener("popstate", pop); window.addEventListener("keydown", keyboard); document.addEventListener("pointerdown", closeOutside); if (!initialData) load();
        return () => { requestId.current++; window.removeEventListener("popstate", pop); window.removeEventListener("keydown", keyboard); document.removeEventListener("pointerdown", closeOutside); };
    }, [load]);
    useEffect(() => {
        // 已读正文保存在当前页面会话中，站内前进或后退时复用。
        if (active !== "entry" || selected) return;
        const id = entryId(path), controller = new AbortController();
        setEntryState({ id, loading: true, failed: false });
        fetch("/api/entries/" + encodeURIComponent(id), { cache: "no-store", signal: controller.signal }).then(async response => {
            if (response.status === 404) { setEntryState({ id, loading: false, failed: false }); return; }
            if (!response.ok) throw Error();
            const value = await response.json();
            if (!controller.signal.aborted) { setDetails(current => ({ ...current, [id]: value.entry })); setEntryState({ id, loading: false, failed: false }); }
        }).catch(() => { if (!controller.signal.aborted) setEntryState({ id, loading: false, failed: true }); });
        // 切换文章后取消上一条请求，避免它改写当前文章的加载状态。
        return () => controller.abort();
    }, [path, selected]);
    useEffect(() => {
        const query = search.trim(), controller = new AbortController();
        setSearchResults([]); setSearchFailed(false); setSearching(!!query);
        if (!query) return;
        const timer = setTimeout(() => {
            fetch("/api/search?q=" + encodeURIComponent(query), { cache: "no-store", signal: controller.signal }).then(async response => {
                if (!response.ok) throw Error();
                const result = await response.json() as { entries: EntrySummary[] };
                if (!controller.signal.aborted) setSearchResults(result.entries);
            }).catch(() => { if (!controller.signal.aborted) setSearchFailed(true); }).finally(() => { if (!controller.signal.aborted) setSearching(false); });
        }, 250);
        // 查询变化时清理上一轮计时和请求，只显示当前关键词的结果。
        return () => { clearTimeout(timer); controller.abort(); };
    }, [search]);
    useLayoutEffect(() => { if (!preferencesReady) return; document.documentElement.dataset.theme = theme; }, [theme, preferencesReady]);
    useEffect(() => { if (!preferencesReady) return; document.documentElement.lang = lang === "zh" ? "zh-CN" : "en"; }, [lang, preferencesReady]);
    useEffect(() => { document.title = (active === "home" ? t("个人手记", "Personal notes") : active === "entry" ? (selected ? title(selected) : loading || entryState.id !== entryId(path) || entryState.loading ? t("加载中", "Loading") : entryState.failed ? t("加载失败", "Loading failed") : t("记录暂不可见", "Entry unavailable")) : active === "subscribe" ? t("订阅更新", "Subscribe") : active === "award" ? t("竞赛奖项", "Competition award") : active === "competitions" && Object.hasOwn(competitionGroups, competitionGroup) ? t(...competitionGroups[competitionGroup]) : name(active)) + " · eAs1nGG-_-"; }, [path, lang, data, loading, selected, entryState]);
    useEffect(() => {
        const canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
        const origin = canonical ? new URL(canonical.href).origin : window.location.origin;
        // 首页和关于页切换语言时，摘要与服务端首屏保持一致。
        const pageDescription = active === "about"
            ? t("我是 ease2K，专业为计算机科学与技术，专注于 Java 后端与 AI 全栈开发。这里介绍我的项目、算法竞赛经历与个人兴趣。", "I’m ease2K. My background is in computer science and technology, and I focus on Java backend and AI full-stack development. Explore my projects, past programming contests and interests.")
            : t("ease2K 的个人博客，记录 AI 全栈开发、Java 后端、数据库、开源项目、算法竞赛经历与日常生活。", "Personal blog of ease2K on AI full-stack development, Java backends, databases, open source, past programming contests and daily life.");
        const url = origin + path, description = isChangelog ? changelogCopy.description[lang] : selected ? lang === "en" ? selected.enSummary || excerpt(selected.enBody || selected.body) : selected.summary || excerpt(selected.body) : pageDescription;
        if (canonical) canonical.href = url;
        for (const [selector, value] of [['meta[name="description"]', description], ['meta[property="og:title"]', document.title], ['meta[property="og:description"]', description], ['meta[property="og:url"]', url], ['meta[property="og:type"]', selected ? "article" : "website"]]) document.querySelector(selector)?.setAttribute("content", value);
        let structured = document.querySelector<HTMLScriptElement>('script[type="application/ld+json"]');
        if (selected) {
            if (!structured) { structured = document.createElement("script"); structured.type = "application/ld+json"; document.head.append(structured); }
            structured.textContent = JSON.stringify({ "@context": "https://schema.org", "@type": "BlogPosting", headline: title(selected), description, datePublished: selected.date, dateModified: selected.modifiedAt || selected.date, author: { "@type": "Person", name: "ease2k" }, mainEntityOfPage: url });
        } else structured?.remove();
    }, [path, lang, selected]);
    useEffect(() => {
        if (focusPage.current) { main.current?.focus({ preventScroll: true }); focusPage.current = false; }
    }, [path]);
    function go(to: string) {
        if (navMore.current) navMore.current.open = false;
        window.dispatchEvent(new Event("ease2k:reading-leave"));
        const destination = new URL(to, window.location.href);
        const from = (to.startsWith("/entry/") || to.startsWith("/award/")) ? (([...sections, "home", "cpp", "competitions"] as string[]).includes(active) ? path : returnPath) : "";
        if (to !== path) window.history.pushState({ entryFrom: from }, "", to);
        setReturnPath(from); focusPage.current = true; setPath(destination.pathname); setReadingQuery(destination.searchParams.get("q")?.trim().slice(0, 200) || ""); if (destination.searchParams.get("lang") === "en") setLang("en"); setTag("all"); setMonth("all"); setSearch(""); searchDialog.current?.close(); window.scrollTo({ top: 0, behavior: "instant" });
        if (to === path) { main.current?.focus({ preventScroll: true }); focusPage.current = false; }
    }
    function internal(href: string, children: ReactNode, className = "") {
        return <a key={href + "|" + className} href={href} className={className} onPointerEnter={() => { if (href.startsWith("/entry/")) preloadBody(); }} onFocus={() => { if (href.startsWith("/entry/")) preloadBody(); }} aria-label={className === "entry-open" ? t("查看详情", "Read entry") : undefined} aria-current={href === path || (className.startsWith("nav-link") && href === link(activeNav)) ? "page" : undefined} onClick={e => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; e.preventDefault(); go(href); }}>{children}</a>;
    }
    function tags(e: EntrySummary) {
        return <div className="tags">{[...new Set(e.tags.map(tagKey))].map(v => <span key={v}>{tagName(v)}</span>)}{e.sample && <span className="sample">{t("示例文章", "Sample")}</span>}</div>;
    }
    function row(e: EntrySummary) {
        return <article className={"entry-row " + (e.kind === "daily" ? "journal-row" : "")} key={e.id} data-entry={e.id}>
            {e.kind === "daily" && <div className="journal-date"><span>{journalDay.format(new Date(e.date))}</span><small>{dates.month.format(new Date(e.date))}</small></div>}
            <div className="entry-text"><div className="entry-meta"><span>{e.kind === "daily" ? <NotebookPen size={12} /> : e.kind === "project" ? <Folder size={12} /> : <BookOpen size={12} />}{tagName(e.tags[0])}</span><time dateTime={e.date} title={t("发布时间（北京时间）", "Published (Beijing time)")}>{published(e.date)}</time>{e.kind !== "daily" && <span>{e.read} {t("分钟", "min")}</span>}{lang === "en" && e.hasEnglishBody === false && <span>Full text in Chinese</span>}{e.modifiedAt && <span className="entry-updated">{t("更新于", "Updated")} <time dateTime={e.modifiedAt}>{published(e.modifiedAt)}</time></span>}</div>
                {internal("/entry/" + e.id, <><h3>{title(e)}</h3><p>{summary(e)}</p></>, "entry-title-link")}{tags(e)}</div>{internal("/entry/" + e.id, <ChevronRight size={19} />, "entry-open")}
        </article>;
    }
    const showOutline = active === "entry" && outline.entry === selected?.id && outline.headings.length >= 2;
    const homeProjects = active === "home" ? list.filter(entry => entry.kind === "project") : [];
    const entryLoading = loading || entryState.id !== entryId(path) || entryState.loading;
    const neighbours = selected ? list.filter(entry => entry.kind === selected.kind) : [];
    const currentIndex = neighbours.findIndex(entry => entry.id === selected?.id);
    const related = useMemo(() => {
        if (!selected) return [];
        const tags = new Set(selected.tags.map(tagKey));
        return list.filter(entry => entry.id !== selected.id)
            .map(entry => ({ entry, score: entry.tags.filter(value => tags.has(tagKey(value))).length }))
            .filter(value => value.score > 0).sort((a, b) => b.score - a.score)
            .slice(0, 3).map(value => value.entry);
    }, [list, selected]);


    return <div className="site journal-site"><a className="skip-link" href="#main">{t("跳到正文", "Skip to content")}</a>
        <header className="site-header"><div className="wrap journal-header-layout">
            {internal("/", <><BrandMark className="brand-icon" /><span>ease2k</span></>, "journal-brand")}
            <nav className="main-nav" aria-label={t("主导航", "Main navigation")}>
                <div ref={navItems} className="nav-items">
                    {mainNav.map(key => internal(link(key), name(key), "nav-link" + (key === "projects" ? " nav-wide" : "") + (activeNav === key ? " active" : "")))}
                    <details className="nav-more" ref={navMore} onBlur={event => {
                        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false;
                    }} onKeyDown={event => {
                        if (event.key !== "Escape" || !event.currentTarget.open) return;
                        event.preventDefault();
                        event.currentTarget.open = false;
                        event.currentTarget.querySelector("summary")?.focus();
                    }}>
                        <summary className={"nav-link" + (["about", "changelog"].includes(activeNav) ? " active" : "") + (activeNav === "projects" ? " nav-more-compact-active" : "")}>{t("更多", "More")}<ChevronDown size={13} aria-hidden="true" /></summary>
                        <div className="nav-more-panel">{moreNav.map(([key, Icon]) => internal(link(key), <><Icon size={15} aria-hidden="true" />{name(key)}</>, "nav-link" + (key === "projects" ? " nav-compact" : "") + (activeNav === key ? " active" : "")))}</div>
                    </details>
                </div>
            </nav>
            <div className="journal-header-tools">
                <button className="search-trigger" aria-label={t("搜索", "Search")} onClick={() => searchDialog.current?.showModal()}><Search size={17} aria-hidden="true" /><span>{t("搜索", "Search")}</span><kbd>⌘ K</kbd></button>
                <button className="journal-tool" aria-label={theme === "dark" ? t("切换至浅色", "Switch to light theme") : t("切换至深色", "Switch to dark theme")} onClick={event => changeTheme(event.currentTarget, () => setTheme(current => current === "dark" ? "light" : "dark"))}>{theme === "dark" ? <Sun size={17} aria-hidden="true" /> : <Moon size={17} aria-hidden="true" />}</button>
                <button className="journal-tool journal-language" onClick={() => setLang(lang === "zh" ? "en" : "zh")} aria-label={t("切换至英文", "Switch to Chinese")}><Globe2 size={15} aria-hidden="true" /><span>{lang === "zh" ? "EN" : "中"}</span></button>
            </div>
        </div></header>

        <main ref={main} tabIndex={-1} className={active === "home" ? "journal-home-main" : "wrap journal-layout" + (active === "entry" ? " journal-layout-reading" : "")} id="main"><div className="main-column">
            {!loading && !data.ready && <div className={"load-notice" + (active === "home" ? " wrap" : "")} role="status"><span>{t("记录暂时未能加载，请重试。", "Entries could not load. Please try again.")}</span><button onClick={() => load()}>{t("重新加载", "Retry")}</button></div>}
            {active === "home" && <><HomeOverview projects={homeProjects} lang={lang} link={internal} continueReading={reading.ready ? <RecentReading entries={homeProjects} records={reading.records} lang={lang} open={go} available={reading.available} /> : null} />{!list.length && (loading ? <div className="wrap loading-state" role="status">{t("正在加载记录…", "Loading entries…")}</div> : !data.ready ? null : <div className="wrap empty-state"><NotebookPen /><h2>{t("记录即将开始", "A fresh page")}</h2><p>{t("发布内容后，这里会按主题展示最新记录。", "Published entries will appear here, organized by topic.")}</p></div>)}</>}

            {([...sections, "cpp"] as string[]).includes(active) && <>
                <div className="page-heading"><div><h1>{name(active)}</h1><p>{active === "daily" ? t("收集生活里的片段，也留住偶然的想法。", "Small moments, passing thoughts, and things worth keeping.") : active === "articles" ? t("汇总日常、学习与项目中的所有文章。", "All my writing, from everyday notes to learning and projects.") : active === "projects" ? t("我做过的项目、遇到的问题和实现过程。", "The projects I build, the problems they solve, and how I make them.") : t("从一个问题开始，慢慢整理成自己的理解。", "Questions, practice, and a growing understanding.")}</p></div></div>
                {active === "projects" && <div className="profile-buttons"><IconLink href={profiles.github}><PlatformIcon platform="github" />GitHub</IconLink></div>}
                {active !== "projects" && active !== "daily" && <nav className="topic-nav" aria-label={t("技术主题", "Technology topics")}>{["articles", "algorithms", "cpp", ...technologyTopics.map(topic => topic.toLowerCase())].map(key => internal("/" + key, <>{name(key)}<small>{list.filter(entry => inSection(entry, key)).length}</small></>, "topic-link" + (active === key ? " active" : "")))}</nav>}
                <div className="filter-bar"><div className="filter-chips">{["all", ...new Set(list.filter(e => inSection(e, active)).flatMap(e => e.tags.map(tagKey)))].map(value => <button key={value} className={tag === value ? "selected" : ""} aria-pressed={tag === value} onClick={() => setTag(value)}>{value === "all" ? t("全部", "All") : tagName(value)}</button>)}</div>{active === "daily" && <select aria-label={t("按月份筛选", "Filter by month")} value={month} onChange={e => setMonth(e.target.value)}><option value="all">{t("所有月份", "All months")}</option>{[...new Set(list.filter(e => e.kind === "daily").map(e => archiveMonth.format(new Date(e.date))))].map(value => <option key={value}>{value}</option>)}</select>}</div>
                {(() => { const items = list.filter(e => inSection(e, active) && (tag === "all" || e.tags.some(value => tagKey(value) === tag)) && (month === "all" || archiveMonth.format(new Date(e.date)) === month)); return loading ? <div className="loading-state" role="status">{t("正在加载记录…", "Loading entries…")}</div> : !data.ready ? null : items.length ? <div className={active === "projects" ? "project-grid" : "entry-list full-list"}>{active === "projects" ? items.map(entry => <ProjectCard key={entry.id} entry={entry} lang={lang} open={go} />) : items.map(row)}</div> : <div className="empty-state"><NotebookPen /><h2>{t("这里还没有记录", "Nothing here yet")}</h2><p>{t("换个筛选条件，或稍后再来看看。", "Try another filter, or check back later.")}</p><button className="secondary-button" onClick={() => { setTag("all"); setMonth("all"); }}>{t("重置筛选", "Reset filters")}</button></div>; })()}
            </>}

            {active === "subscribe" && <Subscriptions lang={lang} />}
            {isChangelog && <Changelog lang={lang} />}
            {active === "entry" && (selected ? <article className="detail journal-article">
                <div className="journal-article-route">
                    <button className="back-link" onClick={() => go(backTo)}><ArrowLeft size={15} aria-hidden="true" />{backTo === "/" ? t("返回首页", "Back to home") : backTo.startsWith("/competitions") ? t("返回竞赛", "Back to contests") : t("返回列表", "Back to entries")}</button>
                </div>
                <h1>{title(selected)}</h1>
                {summary(selected) && <p className="detail-summary">{summary(selected)}</p>}
                <div className="journal-article-byline"><div className="detail-meta article-meta"><span><CalendarDays size={14} aria-hidden="true" /><time dateTime={selected.date}>{published(selected.date)}</time><small>{t("北京时间", "UTC+8")}</small></span><span><Clock3 size={14} aria-hidden="true" />{selected.read} {t("分钟阅读", "min read")}</span>{selected.modifiedAt && <span className="modified-date">{t("实质更新于", "Updated")}<time dateTime={selected.modifiedAt}>{published(selected.modifiedAt)}</time></span>}</div>{tags(selected)}</div>
                {reading.ready && <Suspense fallback={null}><ReadingTools key={"reading-" + selected.id + lang} entry={selected} record={reading.records[selected.id]} lang={lang} available={reading.available} remember={reading.remember} /></Suspense>}<ArticleMaintenance entry={selected} lang={lang} />{selected.kind === "project" && <ProjectCard entry={selected} lang={lang} detail />}{lang === "en" && !selected.enBody && <p className="language-note">This entry is available in Chinese.</p>}{readingQuery && <Suspense fallback={null}><ArticleSearch key={selected.id + lang + readingQuery} query={readingQuery} lang={lang} exampleMatch={Object.values(selected.playground || {}).some(value => value.toLowerCase().includes(readingQuery.toLowerCase()))} clear={() => { window.history.replaceState(window.history.state, "", path); setReadingQuery(""); }} /></Suspense>}<Body searchQuery={readingQuery} text={lang === "en" && selected.enBody ? selected.enBody : selected.body} lang={lang} onOutline={updateOutline} />{selected.playground && <Playground searchQuery={readingQuery} key={selected.id} initial={selected.playground} lang={lang} />}<div className="article-end"><span /><span>{t("感谢阅读", "Thanks for reading")}</span><span /></div><ArticleCorrection key={selected.id} entry={selected} lang={lang} /><nav className="article-neighbours" aria-label={t("前后文章", "Adjacent entries")}>{([[currentIndex > 0 ? neighbours[currentIndex - 1] : null, t("上一篇", "Previous entry")], [neighbours[currentIndex + 1], t("下一篇", "Next entry")]] as const).map(([entry, label], index) => entry ? internal("/entry/" + entry.id, <><small>{label}</small><strong>{title(entry)}</strong></>, "article-neighbour neighbour-" + index) : <span key={index} />)}</nav>{related.length > 0 && <section className="related-entries"><h2>{t("同主题文章", "Related entries")}</h2>{related.map(entry => internal("/entry/" + entry.id, <>{title(entry)}<ArrowUpRight size={14} /></>, "related-link"))}</section>}</article> : entryLoading ? <div className="empty-state loading-state" role="status" aria-busy="true"><h1>{t("正在加载记录…", "Loading your note…")}</h1></div> : entryState.failed ? <div className="empty-state"><NotebookPen /><h1>{t("暂时无法加载这条记录", "Could not load this entry")}</h1><p>{t("请检查网络连接，再点击上方重新加载。", "Check your connection and try again.")}</p><button className="secondary-button" onClick={() => window.location.reload()}>{t("重新加载", "Retry")}</button></div> : <div className="empty-state"><BookOpen /><h1>{t("记录暂不可见", "Entry unavailable")}</h1><p>{t("记录可能已删除，或地址有误。", "The entry may have been removed, or the address may be incorrect.")}</p><button className="secondary-button" onClick={() => go("/")}>{t("回到首页", "Go home")}</button></div>)}

            {active === "competitions" && validCompetitionGroup && <div className="competitions-page">
                {competitionGroup && <button className="back-link" onClick={() => go("/competitions")}><ArrowLeft size={15} />{t("返回竞赛", "Back to contests")}</button>}
                <div className="page-heading"><div><h1>{competitionGroup ? t(...competitionGroups[competitionGroup]) : t("竞赛", "Contests")}</h1><p>{competitionGroup === "tutorials" ? t("记录算法学习与教学中的思考，分享知识，也梳理自己的理解。", "Reflections on learning and teaching algorithms: sharing knowledge and deepening my understanding.") : t("记录比赛中的收获，也整理从基础开始的学习笔记。", "Competition awards and programming notes, starting with the fundamentals.")}</p></div></div>
                {!competitionGroup && <>
                    <nav className="journal-contest-index" aria-label={t("竞赛页面目录", "On this page")}><a href="#ratings">Rating</a><a href="#awards">{t("奖项", "Awards")}</a><a href="#problems">{t("原创题目", "Problems")}</a><a href="#tutorials">{t("算法笔记", "Algorithm notes")}</a></nav>
                    <section id="ratings" className="journal-ratings"><h2>{t("Rating 记录", "Rating history")}</h2><Ratings lang={lang} /></section>
                </>}
                {(!competitionGroup || competitionGroup === "awards") && <section id="awards" className="awards-section"><div className="section-heading"><h2><Trophy size={20} />{t("竞赛奖项", "Competition awards")}</h2>{!competitionGroup && internal("/competitions/awards", <>{t("查看更多", "View more")}<ChevronRight size={14} /></>, "view-all")}</div><div className="award-list">{(competitionGroup ? orderedAwards : orderedAwards.slice(0, 3)).map(a => internal("/award/" + a.id, <>
                    <span className="award-photo"><img src={certificateThumbnail(a.certificate)} srcSet={a.certificate ? [240, 480, 768].map(width => certificateThumbnail(a.certificate, width) + " " + width + "w").join(", ") : undefined} sizes={a.pinned ? "(max-width: 540px) calc(100vw - 76px), 220px" : "(max-width: 540px) 84px, 150px"} width="180" height="128" loading={a.pinned ? "eager" : "lazy"} decoding="async" alt={a.event + " · " + a.award + "获奖证书"} /></span>
                    <div className="award-copy"><div className="award-meta">{a.pinned && <span className="award-pinned"><Pin size={12} aria-hidden="true" />{t("置顶", "Pinned")}</span>}<time dateTime={a.date}>{awardDate(a.date, lang)}</time></div><h3>{lang === "en" && a.enEvent ? a.enEvent : a.event}</h3><p><strong className="award-badge">{lang === "en" && a.enAward ? a.enAward : a.award}</strong>{a.team && <span>{a.team}</span>}</p><span className="award-open">{t("查看获奖证书", "View certificate")}<ArrowUpRight size={14} aria-hidden="true" /></span></div>
                </>, "award-record" + (a.pinned ? " is-pinned" : "")))}</div></section>}
                {(!competitionGroup || competitionGroup === "problems") && <section id="problems" className="authored-problems"><div className="section-heading"><h2><Braces size={20} />{t("练习题", "Exercises")}</h2>{!competitionGroup && internal("/competitions/problems", <>{t("查看更多", "View more")}<ChevronRight size={14} /></>, "view-all")}</div><p>{t("我在 HZAU OJ 发布的题目，可以结合下方的入门笔记练习。", "My problems on HZAU OJ, paired with the introductory notes below.")}</p><div className="authored-problem-grid">{(competitionGroup ? authoredProblems : authoredProblems.slice(0, 3)).map(problem => <article className="authored-problem" key={problem.id}>
                    <div className="problem-meta"><span>{problem.id}</span><code>{problem.topic}</code></div>
                    <h3><a href={problem.href} target="_blank" rel="noopener noreferrer">{lang === "en" ? problem.enTitle : problem.title}</a></h3><p>{lang === "en" ? problem.enSummary : problem.summary}</p>
                    <div className="problem-actions"><a className="problem-open" href={problem.href} target="_blank" rel="noopener noreferrer">{t("打开示例接口", "Open example API")}<ArrowUpRight size={14} aria-hidden="true" /></a>{internal("/entry/" + problem.tutorialId, <><BookOpen size={14} aria-hidden="true" />{t("配套教程", "Read tutorial")}</>, "problem-tutorial")}</div>
                </article>)}</div></section>}
                {(!competitionGroup || competitionGroup === "tutorials") && <section id="tutorials" className="competition-tutorials"><div className="section-heading"><h2><Code2 size={20} />{t("竞赛相关算法", "Competition algorithms")}</h2>{!competitionGroup && internal("/competitions/tutorials", <>{t("查看更多", "View more")}<ChevronRight size={14} /></>, "view-all")}</div><p>{t("从基础概念到代码实现，整理算法讲解、学习笔记与练习心得。", "Algorithm explanations, study notes, and practice reflections, from core concepts to code.")}</p><div className="entry-list full-list">{list.filter(e => inSection(e, "competitions")).sort((a, b) => a.date.localeCompare(b.date)).slice(0, competitionGroup ? undefined : 3).map(row)}</div></section>}
                {!competitionGroup && <section className="campus-portal"><h2>Spring Guides</h2><a className="campus-portal-link" href={portals.spring} target="_blank" rel="noopener noreferrer"><span className="campus-portal-icon"><GraduationCap size={27} strokeWidth={1.6} aria-hidden="true" /></span><span className="campus-portal-copy"><strong>Spring Guides</strong><span>{t("Spring 官方教程", "Official Spring guides")}</span></span><span className="campus-portal-action">{t("访问门户", "Visit portal")}<ArrowUpRight size={17} aria-hidden="true" /></span></a></section>}
            </div>}

            {active === "award" && (() => {
                const award = awards.find(a => a.id === entryId(path));
                return award ? <article className="detail award-detail"><button className="back-link" onClick={() => go(returnPath || "/competitions")}><ArrowLeft size={15} />{t("返回竞赛", "Back to contests")}</button>{award.pinned && <span className="award-pinned"><Pin size={12} aria-hidden="true" />{t("置顶", "Pinned")}</span>}<h1>{lang === "en" && award.enEvent ? award.enEvent : award.event}</h1><p className="detail-summary">{lang === "en" && award.enAward ? award.enAward : award.award}</p><div className="detail-meta"><CalendarDays size={14} /><time dateTime={award.date}>{awardDate(award.date, lang)}</time>{award.team && " / " + award.team}</div><Body text={lang === "en" && award.enDescription ? award.enDescription : award.description} lang={lang} />{award.certificate && <a className="certificate-link" href={certificateUrl(award.certificate)} target="_blank" rel="noopener noreferrer"><img src={certificateUrl(award.certificate)} alt={award.event + " · " + award.award + "获奖证书"} /><span>{t("打开证书原图", "Open certificate")}<ArrowUpRight size={15} aria-hidden="true" /></span></a>}</article> : <div className="empty-state"><Trophy /><h1>{t("奖项记录不存在", "Award not found")}</h1><button className="secondary-button" onClick={() => go("/competitions")}>{t("返回竞赛", "Back to contests")}</button></div>;
            })()}

            {active === "about" && <div className="about-page">
                <div className="page-heading"><div><h1>{t("关于我", "About me")}</h1></div></div>
                <div className="about-identity"><BrandMark className="avatar large" /><div><h2><Nickname /></h2><p>ease2K · AI Full-Stack Developer · Former Competitive Programmer</p></div></div>
                <p className="about-intro">{t("我是 ease2K，专业为计算机科学与技术，专注于 Java 后端与 AI 全栈开发。我的主要技术栈包括 Spring Boot、React 和 TypeScript。", "I’m ease2K. My background is in computer science and technology. I focus on Java backend and AI full-stack development, primarily with Spring Boot, React and TypeScript.")}</p>
                <p className="about-intro">{t("我的项目大多源于实际需求。我使用 Codex 参与需求分析、编码、测试与部署。工作之余，我关注一级方程式赛车（F1），也喜欢模拟赛车。", "I like building things I need. I use Codex to help define requirements, write code, test and deploy my projects. Away from the keyboard, I enjoy watching Formula 1 and sim racing.")}</p>
                <div className="profile-buttons">
                    <IconLink href={profiles.github}><PlatformIcon platform="github" />GitHub</IconLink>
                    <a className="profile-link" href="mailto:eas1ng@outlook.com">{t("邮箱", "Email")}</a>
                    <IconLink href="https://ease2k.github.io/">{t("个人主页", "Personal site")}</IconLink>
                </div>
                <section className="about-section">
                    <h2>{t("代表项目", "Featured projects")}</h2>
                    <p>{t("我目前维护个人博客和 ease2k-Life。博客支持全文搜索和文章版本管理。ease2k-Life 将探店笔记、到店优惠和外卖点餐串联起来，顾客共用一个账号，各家门店独立管理库存、订单和员工权限。", "I maintain this blog and ease2k-Life. The blog supports full-text search and revision history. With ease2k-Life, customers use one account to read reviews, claim vouchers and order food. Each store manages its own inventory, orders and staff permissions.")}</p>
                    <p>{t("Life 的两个前身仍可独立运行。Review 提供附近找店、笔记互动和抢券，已停止常规维护。Takeout 负责单店点餐与配送，仅修复安全问题和严重缺陷。", "Both predecessors still run independently. Review covers nearby shops, posts and vouchers. Its regular maintenance has ended. Takeout handles single-store orders and deliveries and receives only security and critical fixes.")}</p>
                    <div className="about-actions">
                        {/* 使用项目 ID，避免标题变化影响链接。 */}
                        {list.filter(e => e.kind === "project" && ["personal-blog", "ease2k-life", "ease2k-review", "ease2k-sky-out"].includes(e.id)).map(e => internal("/entry/" + e.id, title(e), "text-action"))}
                        {internal("/projects", t("全部项目", "All projects"), "text-action")}
                    </div>
                </section>
                <TechStack lang={lang} />
                {/* 竞赛平台和历史曲线归入过往参赛经历。 */}
                <section className="about-section">
                    <h2>{t("算法竞赛经历", "Competitive programming history")}</h2>
                    <p>{t("我曾用 C++ 参加算法竞赛，和队友一起获得了 2026 年 CCPC 全国邀请赛（秦皇岛）银奖。", "I used to compete in programming contests with C++. My teammates and I won silver at the 2026 CCPC Invitational in Qinhuangdao.")}</p>
                    <div className="about-actions">
                        <IconLink href={profiles.codeforces}>Codeforces</IconLink>
                        <IconLink href={profiles.atcoder}>AtCoder</IconLink>
                        {internal("/competitions", t("查看竞赛记录", "Contest records"), "text-action")}
                    </div>
                </section>
                <Ratings lang={lang} />
                <section className="about-section">
                    <h2>{t("正在关注", "Current interests")}</h2>
                    <div className="interest-tags">{[t("AI 辅助开发", "AI-assisted development"), "Java", t("全栈开发", "Full-stack development"), t("系统设计", "System design"), t("数据库", "Databases"), t("性能优化", "Performance tuning"), t("开源项目", "Open source"), "F1", t("模拟赛车", "Sim racing")].map(v => <span key={v}>{v}</span>)}</div>
                </section>
                <section className="about-section">
                    <h2>{t("关于这个站点", "About this website")}</h2>
                    <p>{t("本站收录技术文章、项目开发记录与日常随笔。", "This site collects my technical articles, project notes and personal essays.")}</p>
                    <div className="about-actions">{internal("/entry/personal-blog", <>{t("查看站点项目", "Read about the site")}<ChevronRight size={15} /></>, "text-action")}<a className="text-action" href={sourceRepository} target="_blank" rel="noopener noreferrer"><PlatformIcon platform="github" />{t("查看 GitHub 源码", "View source on GitHub")}<ArrowUpRight size={15} aria-hidden="true" /></a></div>
                </section>
            </div>}
            {!isChangelog && (!["home", ...sections, "cpp", "entry", "award", "competitions", "about", "subscribe"].includes(active) || (active === "competitions" && !validCompetitionGroup)) && <div className="empty-state"><Search /><h1>404</h1><p>{t("这个页面不存在。", "This page does not exist.")}</p><button className="secondary-button" onClick={() => go("/")}>{t("回到首页", "Go home")}</button></div>}
        </div>{showOutline && <aside className="sidebar sidebar-with-toc"><Suspense fallback={null}><ArticleToc headings={outline.headings} activeId={outline.activeId} lang={lang} /></Suspense></aside>}</main>

        <footer className="site-footer wrap">
            <div><div className="footer-identity">{ownerEnabled ? <a className="footer-owner" href="/_owner?from=footer" target="_blank" rel="noopener noreferrer nofollow" aria-label={t("站主入口", "Owner workspace")} title={t("站主入口", "Owner workspace")}><strong><Nickname /></strong></a> : <strong><Nickname /></strong>}<span> / ease2k</span></div>{active !== "home" && <p>{t("记录当下，留给以后。", "Notes for now. Something to return to.")}</p>}</div>
            <div className="footer-actions">{internal("/about", <><UserRound size={14} aria-hidden="true" />{name("about")}</>)}{internal(changelogPath, <><History size={14} aria-hidden="true" />{name("changelog")}</>)}{internal("/subscribe", <><Rss size={14} />{t("订阅更新", "RSS feed")}</>)}<a href={sourceRepository} target="_blank" rel="noopener noreferrer"><PlatformIcon platform="github" />{t("博客源码", "Blog source")}<ArrowUpRight size={13} aria-hidden="true" /></a><button onClick={() => window.scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" })}><ArrowUp size={14} />{t("回到顶部", "Back to top")}</button></div>
        </footer>

        <dialog ref={searchDialog} className="search-dialog" aria-label={t("搜索站内内容", "Search this site")} onClick={e => { if (e.target === e.currentTarget) searchDialog.current?.close(); }}><div className="dialog-top"><Search size={21} /><input autoFocus value={search} onChange={e => setSearch(e.target.value)} placeholder={t("搜索文章、项目和日常…", "Search writing, projects, and notes…")} aria-label={t("搜索内容", "Search content")} /><button className="icon-button" aria-label={t("关闭搜索", "Close search")} onClick={() => searchDialog.current?.close()}><X size={18} /></button></div><div className="search-content"><p className="sr-only" role="status">{search.trim() ? t(`找到 ${searchResults.length} 条结果`, `${searchResults.length} results found`) : ""}</p>{search.trim() ? searching ? <p className="search-help" role="status">{t("正在搜索…", "Searching…")}</p> : searchFailed ? <p className="search-help" role="alert">{t("搜索暂时失败，请修改关键词重试。", "Search failed. Edit your query to retry.")}</p> : searchResults.length ? searchResults.map(e => internal("/entry/" + e.id + "?q=" + encodeURIComponent(search.trim().slice(0, 200)) + (e.searchLanguage ? "&lang=en" : ""), <><span className="search-kind">{name(e.section === "competitions" ? "competitions" : e.kind === "article" ? "articles" : e.kind === "project" ? "projects" : "daily")}</span><strong><HitText text={title(e)} query={search} /></strong><p><HitText text={e.searchSnippet || summary(e)} query={search} /></p></>, "search-result")) : <div className="search-empty"><Search size={26} /><p>{t("没有找到相关内容，试试更短的关键词。", "No results. Try a shorter search.")}</p></div> : <><p className="search-help">{t("从感兴趣的主题开始", "Start with a topic")}</p><div className="suggestions">{["C++", "STL", ...technologyTopics].map(v => <button key={v} onClick={() => setSearch(v)}>{v}</button>)}</div></>}</div><div className="dialog-bottom"><span>{t("搜索本站内容", "Search this site")}</span><span>Esc {t("关闭", "to close")}</span></div></dialog>


    </div>;
}
