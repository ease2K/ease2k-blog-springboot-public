# ease2k Blog · Spring Boot

**English** | [简体中文](README.zh-CN.md)

[![License: MITNC-1.0](https://img.shields.io/badge/License-MITNC--1.0-red.svg)](LICENSE)

This public edition includes sample articles on HTTP requests and drafts, plus profiles of the blog and ease2k-Takeout. Read articles and daily notes in English or Chinese, browse projects and contest results, search full text or subscribe via RSS. The owner workspace supports Markdown drafts, publishing, revision history, series and image management.

Spring Boot 4.1.2 and Spring MVC on Java 27 serve HTML, assets, JSON and RSS on one port. Vite builds the React and TypeScript frontend. The workspace uses MyBatis with PostgreSQL and includes scripts to import legacy SQLite data.

[Run locally](#run-locally) · [Trace a request](#trace-a-request) · [Public API](#public-api) · [Owner workspace](#owner-workspace) · [Configuration](#configuration)

## Run locally

Install JDK 27, Maven, Node.js 22.13.0+, npm, PostgreSQL with its command-line tools and OpenSSL. On macOS the script looks for JDK 27. If Maven is missing from `PATH`, it tries IntelliJ IDEA’s Maven. Set `MAVEN_CMD` to select another executable.

```bash
./run-local.sh
```

Open the [local blog](http://127.0.0.1:8089/). PostgreSQL stores data in `data/postgres/` and listens only on `127.0.0.1:55432`. Press Ctrl+C to stop the site and run `./start-local.sh stop-db` to stop its database. With dependencies cached, use `BLOG_OFFLINE=1 ./run-local.sh`.

For a packaged release, extract it and run `./start-local.sh` with JDK 27 and PostgreSQL tools. The JAR includes the built frontend.

### Debug in IntelliJ IDEA

1. Open [pom.xml](pom.xml). Set both the project SDK and Maven Runner JRE to JDK 27.
2. Run `npm --prefix frontend ci` once, then `npm --prefix frontend run build`.
3. Run Maven `compile` to copy `frontend/dist/` into `target/classes/static/`. Debug [BlogApplication.main()](src/main/java/com/ease2k/blog/BlogApplication.java).
4. Open the [example article](http://127.0.0.1:8089/entry/spring-web-request) with a breakpoint in `PageController.article()`. Compare the JSON request below in `ArticleController.entry()`.
5. Recompile and restart after Java or seed JSON edits. For frontend changes, rebuild with Vite before compiling and restarting.

### Project layout

| Directory | Contents |
| --- | --- |
| [src/main/java/com/ease2k/blog/controller/](src/main/java/com/ease2k/blog/controller/) | Public pages, article APIs, RSS, sitemap and images |
| [src/main/java/com/ease2k/blog/service/](src/main/java/com/ease2k/blog/service/) | Article queries, search, HTML and contest ratings |
| [src/main/java/com/ease2k/blog/repository/](src/main/java/com/ease2k/blog/repository/) | Seed content and public snapshots |
| [src/main/java/com/ease2k/blog/owner/](src/main/java/com/ease2k/blog/owner/) | Owner login, drafts, publishing, series and images |
| [src/main/java/com/ease2k/blog/config/](src/main/java/com/ease2k/blog/config/) | Origins, cache policies and headers |
| [src/main/resources/](src/main/resources/) | Application settings, seed articles and contest data |
| [frontend/](frontend/) | React apps, styles and static assets |
| [deploy/](deploy/) and [scripts/](scripts/) | Database migration, backups, Linux services and builds |

## Trace a request

`GET /api/entries/spring-web-request` follows this path.

```text
ArticleController.entry()
  → ArticleService.findById()
    → ArticleRepository.findById()
      → Look up the article by ID in the current public snapshot
```

1. [ArticleController](src/main/java/com/ease2k/blog/controller/ArticleController.java) maps the route with `@GetMapping` and reads the ID through `@PathVariable`. It returns an entry or HTTP 404.
2. Spring injects [ArticleServiceImpl](src/main/java/com/ease2k/blog/service/ArticleServiceImpl.java) through the constructor. The service delegates the lookup to `ArticleRepository`.
3. [SnapshotArticleRepository](src/main/java/com/ease2k/blog/repository/SnapshotArticleRepository.java) keeps an immutable list, ID index and image references. [SeedArticles](src/main/java/com/ease2k/blog/repository/SeedArticles.java) loads seed data at startup. With the workspace enabled, `OwnerEntries.published()` supplies merged data. A committed public change increments the version so the next read rebuilds the snapshot.
4. Lists and search share versioned summaries. Detail responses add both language bodies and exercise settings. Search checks titles, summaries, bodies and tags and returns up to 30 matches with excerpts.
5. For HTML, [PageController](src/main/java/com/ease2k/blog/controller/PageController.java) uses [HtmlPageRenderer](src/main/java/com/ease2k/blog/service/HtmlPageRenderer.java) to assemble the template, content, metadata and initial JSON. CommonMark renders the initial body. The [React entry point](frontend/client.tsx) adds math, syntax highlighting and interactive controls.

### Interfaces and implementations

Follow constructor dependencies from the controller to the service and repository. Set breakpoints at each layer. Workspace SQL lives in MyBatis mappers such as [OwnerEntryMapper](src/main/java/com/ease2k/blog/owner/OwnerEntryMapper.java).

| Interface | Implementation | Responsibility |
| --- | --- | --- |
| `ArticleService` | `ArticleServiceImpl` | Articles, search, RSS and sitemap |
| `ArticleRepository` | `SnapshotArticleRepository` | Public content and image references |
| `PageRenderer` | `HtmlPageRenderer` | Server-rendered pages |
| `RatingsService` | `RatingsServiceImpl` | Contest rating updates |
| `OwnerEntries` | `SqliteOwnerEntries` | Drafts, publication, history and daily notes |
| `OwnerSeries` | `SqliteOwnerSeries` | Series management |
| `OwnerMedia` | `SqliteOwnerMedia` | Image library and public images |
| `OwnerSessions` | `SqliteOwnerSessions` | Sign-in and session checks |

`OwnerAccessFilter` and `OwnerSecurity` check origins, authentication and write tokens. `OwnerWorkbench` reads entries, media and export data in one transaction. `DailyNoteInbox` reads pending JSON from the editor directory and saves or publishes via `OwnerEntries`, preserving existing same-day entries. The package includes `daily-note-submit.sh`.

## Public API

All routes below accept `GET`.

| Path | Response |
| --- | --- |
| `/`, `/articles`, `/daily`, `/projects`, `/competitions` | Public pages |
| `/entry/{id}` | Article HTML with initial content |
| `/api/index` | `{ entries, ready }` with summaries |
| `/api/entries/{id}` | `{ entry }` including Markdown |
| `/api/search?q=keyword` | `{ entries }`, empty for blank queries |
| `/api/exports/articles` | Full public export with version and readiness. `/api/blog` redirects here with 308 |
| `/api/ratings` | Codeforces and AtCoder ratings and contest history |
| `/feed.xml`, `/feed/technical.xml` | All posts and technical posts, up to 50 items each |
| `/sitemap.xml`, `/robots.txt` | Search engine indexing |
| `/media/{name}` | Public images |
| `/healthz` | Health check returning `{"status":"UP"}` |

```bash
base=http://127.0.0.1:8089
curl -fsS "$base/healthz"
curl -fsS "$base/api/index"
curl -fsS "$base/api/entries/spring-web-request"
curl -fsS --get --data-urlencode 'q=PostgreSQL' "$base/api/search"
curl -fsS "$base/feed.xml"
```

The bundled ratings snapshot is empty. Set `BLOG_RATINGS_LIVE=true` and specify `BLOG_CODEFORCES_HANDLE` or `BLOG_ATCODER_HANDLE`. Redis saves snapshots by platform and account and restores only configured accounts. Production refreshes ratings about 15 minutes after each run finishes. If a platform is unavailable, its last successful or bundled data remains available with a `stale` flag. Enable `BLOG_RATINGS_CACHE_ENABLED=true` to persist successful snapshots in Redis. Restored data stays stale until a successful refresh.

Enable `BLOG_SEARCH_CACHE_ENABLED=true` and configure `SPRING_DATA_REDIS_HOST`, `SPRING_DATA_REDIS_PORT` and `SPRING_DATA_REDIS_PASSWORD` to cache nonempty results for two minutes. Keys include the public content version. Search falls back to the in-memory index if Redis is unavailable.

Set `MANAGEMENT_SERVER_PORT` to a separate free port for loopback access to `/actuator/prometheus`. Each process reports `blog_search_cache_requests_total` by outcome and `blog_search_duration_seconds` by mode, including P95.

## Content and publishing

- **Seed articles** load from [articles.json](src/main/resources/data/articles.json) at startup. A file of the same name under `BLOG_CONTENT_DIRECTORY` replaces the bundled data.
- **Online entries** store JSON in PostgreSQL’s `entries.payload`. Matching IDs and trash markers override seed entries. Lists, search and RSS exclude private, sample-only and empty entries.
- **Drafts** autosave to `working_copies`. Readers see the last published version until you publish again. Withdrawing an article removes it from public view. Restoring from trash creates a private draft.
- **Images** live in `media/`. The workspace serves only images referenced by public content. Read-only imports use `public-media/`.
- **Revisions** prevent stale edits from overwriting newer ones. `history` keeps content, visibility and article dates. Saving a restored version creates a new revision.

## Owner workspace

From source, run all three commands. In an extracted release, use the last two.

```bash
./build-release.sh
./start-local.sh setup-owner
./start-local.sh
```

Use an interactive terminal and a password of at least 12 characters. Skip setup to keep existing `owner.json` credentials. Repeating setup resets credentials and invalidates sessions. Open the [workspace](http://127.0.0.1:8089/_owner) to test drafts, publishing, history and trash. Writes include same-origin information and a CSRF token.

Edit the sample HTTP article, wait for autosave and open the public page in a second tab. Publish, reload the page and inspect the revision history. Move a test article to the trash, verify a 404 and restore it as a draft.

## Configuration

| Environment variable | Purpose |
| --- | --- |
| `SERVER_ADDRESS`, `SERVER_PORT` | Listen on `127.0.0.1:8089` by default |
| `BLOG_CONTENT_DIRECTORY` | External directory containing `articles.json` |
| `BLOG_EDITOR_DIRECTORY` | Private data directory that enables the workspace |
| `BLOG_DATABASE_URL`, `BLOG_DATABASE_USERNAME`, `BLOG_DATABASE_PASSWORD` | External PostgreSQL connection. Local scripts start a dedicated instance by default |
| `BLOG_LOCAL_DATABASE_PORT`, `BLOG_LOCAL_DATA_DIRECTORY` | Local port and data directory, defaulting to `55432` and `$PWD/data` |
| `SPRING_PROFILES_ACTIVE=production` | Production settings with live ratings by default |
| `BLOG_PUBLIC_ORIGIN` | Canonical origin for HTML, feeds and sitemap. Production requires HTTPS |
| `BLOG_OWNER_PROXY_SECRET` | Shared secret for the local HTTPS proxy and production workspace |
| `BLOG_RATINGS_LIVE` | Enable or disable live ratings |
| `BLOG_CODEFORCES_HANDLE`, `BLOG_ATCODER_HANDLE` | Contest handles, empty by default |
| `BLOG_OFFLINE=1` | Use cached build dependencies |
| `MAVEN_CMD` | Maven executable |

## Build and troubleshooting

`./build-release.sh` runs TypeScript checks, Vite and Maven. It writes `blog.jar`, `ease2k-blog-springboot-postgresql.tar.gz` and a checksum under `target/release/`. See the [deployment guide](deploy/DEPLOY.md) for imports, backups and recovery.

| Symptom | What to check |
| --- | --- |
| `release version 27 not supported` | Check `java -version`, Maven’s JDK and the IDEA runner JRE. |
| Missing `static/index.html` or template markers | Build the frontend before Maven compilation or packaging. |
| `/_owner` returns 404 | Use loopback locally and configure the editor directory. Check the production HTTPS proxy. |
| Stale articles | Verify the content directory, restart after seed edits and check for online overrides. |
| TypeScript or Vite failure | Check Node.js, run `npm --prefix frontend ci` and then `npm --prefix frontend run check`. |

[Asset credits](frontend/public/brands/CREDITS.md)

See also the [Node.js edition](https://github.com/ease2K/ease2k-blog-public).

## License

Original software and technical documentation that ease2k has the right to license are covered by [MITNC-1.0](LICENSE) (MIT + NO CLAUDE License). Third-party code, dependencies, course templates, contributions and assets retain their respective licenses. Personal writing, journal entries, images, certificates and other reserved content are excluded.
