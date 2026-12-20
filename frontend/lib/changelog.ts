type Localized = Record<"zh" | "en", string>;
type Release = { date: string; title: Localized; changes: Localized[] };

export { changelogPath, changelogCopy } from "./changelog-meta";

// 按更新日期倒序排列，同一天的相关改动合并展示。
export const releases: Release[] = [
    {
        date: "2026-12-20",
        title: { zh: "从单店外卖到 ease2k-Life", en: "From single-store ordering to ease2k-Life" },
        changes: [
            { zh: "新增多门店点餐手记，保留 Takeout 的核价案例。", en: "Added a multi-store ordering walkthrough alongside the original Takeout checkout notes." },
            { zh: "更新首页和作者介绍，重写博客项目手记，说明文章撤回后搜索和缓存如何更新。", en: "Updated the homepage and About page, and traced what happens to search and caches when a post goes private." },
        ],
    },
    {
        date: "2026-12-15",
        title: { zh: "更新首页介绍、技术栈与项目文章", en: "Updated the homepage bio, tech badges, and project articles" },
        changes: [
            { zh: "更新首页与「关于我」的中英文简介，将开发方向表述为「Java 后端与 AI 全栈开发」。", en: "Updated the bilingual homepage and About bios to describe a focus on Java backend and AI full-stack development." },
            { zh: "首页与「关于我」使用与 GitHub 个人主页同款的技术栈徽章，按类别显示图标和技术名称。", en: "The homepage and About page use GitHub profile-style badges that show each technology's icon and name by category." },
            { zh: "重写 ease2k-Takeout 项目文章，介绍顾客点餐、订单结算、实时通知与经营报表。", en: "Rewrote the ease2k-Takeout article to cover ordering, checkout, live alerts, and sales reports." },
            { zh: "重写个人博客项目文章，说明文章发布后首页摘要、全文搜索与详情页如何同步更新。", en: "Rewrote the blog project article to explain how publishing keeps homepage summaries, full-text search, and article pages in sync." },
            { zh: "页眉、个人头像和浏览器标签页统一使用 E-Code 标志，并更新链接分享预览图。", en: "The header, profile image, and browser tab now use the E-Code mark. Shared links also have a new preview image." },
            { zh: "「关于我」集中展示代表项目、竞赛经历和联系方式。技术栈按用途分组，具体版本信息保留在项目文档中。", en: "The About page brings together featured projects, contest history, and contact links. The tech stack groups tools by use, with version details in the project documentation." },
        ],
    },
    {
        date: "2026-12-01",
        title: { zh: "优化静态资源交付和文章更新", en: "Improved asset delivery and article updates" },
        changes: [
            { zh: "发布包预压缩 JavaScript、CSS 和 SVG，Nginx 可直接发送这些文件，减少应用服务的压缩开销。", en: "Release packages include precompressed JavaScript, CSS, and SVG files that Nginx can serve directly." },
            { zh: "文章发布或撤下后，重建公开文章列表时省去工作台专栏查询。", en: "Refreshing the public article list after publication or withdrawal skips the workbench's series query." },
        ],
    },
    {
        date: "2026-12-01",
        title: { zh: "接入 Redis 搜索缓存与 Rating 快照", en: "Added Redis search caching and rating snapshots" },
        changes: [
            { zh: "站内搜索可将非空结果缓存 2 分钟。文章更新或撤下后，下一次查询就会使用新内容。Redis 不可用时继续使用本地索引。", en: "Site search can cache non-empty results for two minutes. Edits and withdrawals take effect on the next search. If Redis is unavailable, searches use the local index." },
            { zh: "新增搜索缓存命中、未命中、回退次数和搜索 P95 耗时指标。", en: "Added metrics for search cache hits, misses, fallbacks, and 95th-percentile search latency." },
            { zh: "分别保存 Codeforces 和 AtCoder 最近一次成功的 Rating 快照，服务重启后可恢复，并继续刷新。", en: "The service can restore the last successful Codeforces and AtCoder rating snapshots after a restart and refresh each platform separately." },
        ],
    },
    {
        date: "2026-11-30",
        title: { zh: "补全技术栈，调整关于我页面", en: "Updated the tech stack and About page" },
        changes: [
            { zh: "首页和「关于我」展示同一份技术栈，补齐技术名称和版本。", en: "The homepage and About page now show the same expanded tech stack with names and versions." },
            { zh: "「关于我」依次展示头像、简介和技术栈，并拉开平台链接与上方分隔线的距离。", en: "The About page shows the avatar, short bio, and tech stack in that order, with more space above the platform links." },
        ],
    },
    {
        date: "2026-11-30",
        title: { zh: "调整夜间阅读配色", en: "Refined the dark reading theme" },
        changes: [
            { zh: "夜间模式改用蓝灰底和暖白正文，区分页面、卡片和代码块的底色。", en: "Dark mode now uses blue-gray surfaces and warm off-white body text, with separate shades for the page, cards, and code blocks." },
            { zh: "首页夜景调亮山峦并换上暖色月亮，项目记录按钮更醒目，标志和导航选中项继续使用原来的蓝色。", en: "The homepage mountains are brighter, the moon is warmer, and the Project notes button is easier to spot. The logo and active navigation items retain their original blue." },
        ],
    },
    {
        date: "2026-11-28",
        title: { zh: "记录工作台文章操作", en: "Added article operation logs" },
        changes: [
            { zh: "工作台通过 Spring AOP 记录文章保存、移入回收站和恢复操作的结果与耗时，便于按文章 ID 排查问题。", en: "The workspace uses Spring AOP to log the outcome and duration of saves, moves to the trash, and restores. Each log includes the article ID for troubleshooting." },
        ],
    },
    {
        date: "2026-11-27",
        title: { zh: "更新个人介绍", en: "Updated the personal bio" },
        changes: [
            { zh: "更新「关于我」的中英文自我介绍。", en: "Updated the Chinese and English bios on the About page." },
        ],
    },
    {
        date: "2026-11-27",
        title: { zh: "首页与文章页改版", en: "Redesigned homepage and article pages" },
        changes: [
            { zh: "首页换上山峦封面。精选阅读改为项目记录，旁边列出常用的技术栈。", en: "The homepage has a new mountain cover. It features project notes alongside the tech stack." },
            { zh: "文章标题、摘要和发布时间重新排版，竞赛入口移回顶部导航。", en: "Article titles, summaries, and publication dates have a new layout. Contests is back in the top navigation." },
            { zh: "移除公开专栏页和专栏 RSS。原有文章仍可单独阅读，已有阅读进度可以继续恢复。", en: "Removed public series pages and series RSS feeds. Individual articles and saved reading positions are still available." },
        ],
    },
    {
        date: "2026-11-25",
        title: { zh: "简化文章保存与页面初始化", en: "Simplified article saves and page initialization" },
        changes: [
            { zh: "站主保存文章时直接返回该篇文章和专栏信息，复用首次发布时间。", en: "Saving returns the article and its series information directly and reuses its first publication date." },
            { zh: "文章初始页面复用同一份摘要，前端在挂载前确定阅读语言。", en: "The initial article page reuses one summary, and the browser selects the reading language before mounting the app." },
        ],
    },
    {
        date: "2026-11-25",
        title: { zh: "加快站内搜索和文章列表", en: "Faster site search and article lists" },
        changes: [
            { zh: "文章发布或撤下后同步更新搜索索引，搜索时省去反复转换中英文标题、正文和标签大小写的开销。", en: "The search index updates when articles are published or withdrawn and reuses case-normalized titles, text, and tags for each query." },
            { zh: "公开快照省去工作台专用的修订字段和历史发布时间查询。", en: "Public snapshots skip workspace revision metadata and history lookups for first publication dates." },
            { zh: "文章列表直接使用按发布时间排好的结果，切换筛选和阅读时复用日期格式及专栏数据。", en: "Article lists use publication order from the server and reuse date formatters and series data as readers filter or navigate." },
        ],
    },
    {
        date: "2026-11-25",
        title: { zh: "博客数据迁移到 PostgreSQL", en: "Moved blog data to PostgreSQL" },
        changes: [
            { zh: "文章、草稿、修订历史、专栏和图片记录迁入 PostgreSQL，原有文章链接继续可用。", en: "Articles, drafts, revision history, series, and image records moved to PostgreSQL. Existing article links still work." },
            { zh: "工作台继续使用原密码，已有登录会话会在迁移时失效。", en: "The existing workspace password still works. Sessions from before the migration expire." },
            { zh: "更新站点备份方式，数据库备份与站主凭据、上传图片一并保存。", en: "Site backups now save the PostgreSQL archive together with owner credentials and uploaded images." },
        ],
    },
    {
        date: "2026-11-24",
        title: { zh: "简化文章列表和搜索处理", en: "Simplified article lists and search" },
        changes: [
            { zh: "文章列表、专栏和搜索直接使用后端生成的公开文章摘要，打开详情后再加载完整正文。", en: "Article lists, series, and search use the public summaries generated by the server. Full text loads when an article is opened." },
            { zh: "缺少摘要的文章仍会从正文生成摘录，搜索继续支持中英文内容。", en: "Articles with no summary still get an excerpt from their text, and search continues to cover Chinese and English content." },
        ],
    },
    {
        date: "2026-11-24",
        title: { zh: "工作台、认证与备份更新", en: "Workspace, sign-in, and backup updates" },
        changes: [
            { zh: "工作台请求改由 Spring MVC 解析，列表、媒体查询和导出由服务层统一管理事务。", en: "Spring MVC now handles workspace requests, and the service layer manages transactions for lists, media queries, and exports." },
            { zh: "站主认证和写请求校验接入 Spring Security，原密码可继续登录。", en: "Spring Security now handles owner authentication and write-request checks. Existing passwords still work." },
            { zh: "SQLite 自动升级历史表并为首次发布时间查询建立索引，原有文章和草稿可继续读取。", en: "SQLite automatically upgrades the revision history and indexes first-publication lookups while preserving existing articles and drafts." },
            { zh: "公开文章导出迁到新地址，旧链接会自动跳转。定时备份改用 Python，并校验备份与恢复副本。", en: "Public article exports have a new address and existing links redirect. Scheduled backups now use Python and verify both the snapshot and a restored copy." },
        ],
    },
    {
        date: "2026-11-24",
        title: { zh: "博客后端接入 MyBatis", en: "The blog backend now uses MyBatis" },
        changes: [
            { zh: "文章、草稿、历史版本、专栏、图片和登录会话的数据库读写改用 MyBatis。", en: "MyBatis now handles database reads and writes for articles, drafts, revision history, series, images, and sign-in sessions." },
            { zh: "沿用原有 SQLite 数据库，保留文章、草稿、历史版本和图片。", en: "The existing SQLite database continues to store articles, drafts, revision history, and image records." },
        ],
    },
    {
        date: "2026-11-21",
        title: { zh: "补充 Spring Boot 项目文档", en: "Expanded the Spring Boot guide" },
        changes: [
            { zh: "项目文档补充本地启动和 IntelliJ IDEA 调试步骤，并以文章请求为例，说明如何从控制器追踪到数据层。", en: "The guide covers local setup and debugging in IntelliJ IDEA, then traces an article request from the controller to the data layer." },
        ],
    },
    {
        date: "2026-11-20",
        title: { zh: "Spring Boot 版", en: "Spring Boot edition" },
        changes: [
            { zh: "示例覆盖文章查询、Markdown 渲染、草稿和发布。", en: "Examples cover article queries, Markdown rendering, drafts, and publishing." },
        ],
    },
];
