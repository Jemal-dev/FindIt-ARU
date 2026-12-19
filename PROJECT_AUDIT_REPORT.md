# FindIt@ARU Project Audit Report

**Audit date:** 2026-12-19  
**Scope:** Read-only source, configuration, schema, and dependency review of the existing project. The only file created for this audit is this report. No application, configuration, or database files were changed.

## Executive summary

FindIt@ARU has a substantial working implementation in source: public browsing and contact, cookie-based authentication, user reporting and image handling, conventional matching, claims, notifications, dashboards, and admin workflows are connected to MySQL-backed API modules. The project has ordered SQL migrations, backend unit and integration test files, and a responsive React UI with a persisted theme provider.

The main production blockers are deployment configuration and runtime verification, plus one important reliability issue in report creation/editing: the API can return an error after the database change has already committed if matching refresh fails. Before public launch, verify a clean migration and the complete workflows against the target XAMPP/MySQL-compatible version, run the integration suite, exercise the UI in a browser, and provide the production API/rewrite and security configuration.

## Audit method and limits

- Inspected the project file inventory, React route tree, layouts, shared auth/API/theme components, key feature pages, Express app/configuration/middleware, route modules, services, validation, SQL migrations, package scripts, .env.example, .gitignore, and README.
- Ran node --check on all **31 backend JavaScript source files**: no syntax failures.
- Did not run unit/integration tests, a frontend production build, database migrations, or live API/database checks. No server/.env was present in the visible project root inventory, and an XAMPP database could not be verified in this source-only audit. The build script writes generated output, and no browser/deployment environment was available. Accordingly, runtime and visual behavior below is not presented as proven.
- No deployment configuration (Docker, reverse proxy, Netlify, Vercel, or equivalent) was found in the inspected project files.

## 1. Fully implemented in source (runtime not independently verified)

- **Public navigation and page routes:** client/src/App.jsx, client/src/layouts/PublicLayout.jsx. The app routes /, /contact, /items, item details, login, registration, student workspace, and administrator workspace. About is a section on the home page; AboutPage.jsx exists but is not mounted by App.jsx.
- **Authentication and role checks:** client/src/components/AuthProvider.jsx, client/src/components/RequireAuth.jsx, server/src/modules/auth/, server/src/middleware/authenticate.js. Registration only accepts student, instructor, and staff; admin provisioning and role changes are protected in the admin routes. Sessions use JWTs in an HTTP-only cookie and a database session row. Passwords use bcryptjs; public user objects omit the password hash.
- **Item reporting, browsing, ownership restrictions, and images:** client/src/pages/ReportItemPage.jsx, ItemsPage.jsx, ItemDetailsPage.jsx, EditItemPage.jsx; server/src/modules/items/. SQL uses prepared statements. Owner checks gate edit/delete. Uploads enforce count/size/MIME declaration and inspect basic JPEG/PNG/WebP signatures before storing UUID-named files outside static hosting.
- **Conventional matching, claims, and notifications:** server/src/modules/matches/, server/src/modules/claims/, server/src/modules/notifications/; corresponding client pages are present. Matching uses category, location, date proximity, and shared terms; no paid AI/image model integration was found.
- **Administrator workflows:** client/src/pages/AdminDashboard.jsx, AdminVerificationPage.jsx, AdminUsersPage.jsx, AdminCatalogPage.jsx, AdminContactMessagesPage.jsx, SettingsPage.jsx; corresponding API modules exist. Settings, catalog, claims, user management, verification, analytics, and contact-message routes have admin role checks in source.
- **Contact/help:** client/src/pages/ContactPage.jsx, server/src/modules/contact/, migration 014_create_contact_messages.sql. The server validates and stores messages; admin inbox APIs are role-protected and rate-limited submissions are configured.
- **Schema foundation:** migrations database/migrations/001 through 014 define users, sessions, categories, locations, items, images, matches, claims, notifications, review status, and contact messages, with indexes and foreign keys.
- **Theme and responsive structure:** client/src/components/ThemeProvider.jsx, ThemeToggle.jsx, and Tailwind-based components implement persisted light/dark choice and global dark class application. Desktop/mobile layouts and mobile menu code exist. Actual device-level rendering and contrast have not been browser-tested in this audit.

## 2. Partially implemented features

- **Production-ready frontend/API integration — High**  
  **Files:** client/src/lib/api.js, client/vite.config.js, server/src/config/env.js, deployment configuration (absent). Client requests use relative /api/... paths. The only API proxy is Vite's development proxy to port 4000; there is no production API base configuration, same-origin reverse proxy, static-host rewrite, or deployment manifest. A static deployment may load the SPA but fail API calls or direct-route refreshes.  
  **Why it matters:** All authenticated and data-backed pages depend on the API being routed correctly; SPA URLs also need host fallback to index.html.  
  **Recommendation:** Select the target host, document/build its /api proxy and SPA fallback, configure exact allowed origins and cookie domain/SameSite behavior, and verify direct refreshes on every route.

- **Verification coverage — High**  
  **Files:** server/test/*.test.js, client/package.json, server/package.json. Server unit and integration test files are present. There is no frontend component/browser test setup in the inspected manifests, and this audit did not execute tests.  
  **Why it matters:** Route availability, browser behavior, accessibility, responsive layout, and integrated API flows are not established by source inspection alone.  
  **Recommendation:** Run existing server unit and integration tests against a disposable configured database; add browser-level coverage for registration/login/logout, reporting/upload, claims, matching, admin access, and contact, then run it in CI.

- **Local development environment — Medium**  
  **Files:** .env.example, server/src/config/env.js, README.md. Safe variable names/defaults are documented for XAMPP, but no local server/.env or live XAMPP connection was available to verify the actual credentials, MySQL compatibility, or applied migration state.  
  **Why it matters:** A configured project is not proof that the target database is reachable or that migrations apply cleanly on the installed XAMPP release.  
  **Recommendation:** Verify locally using the documented XAMPP setup and record the exact successful database version and migration/test commands.

- **Accessibility and visual quality — Medium**  
  **Files:** client/src/layouts/, client/src/pages/, client/src/styles.css. Focus-visible styles, labels, loading/status roles, responsive utilities, and accessible names appear in source. No automated accessibility scan, keyboard-only review, screen-reader review, or viewport/browser inspection was performed.  
  **Why it matters:** Static class inspection cannot prove contrast, zoom behavior, focus order, dialogs, or mobile overflow.  
  **Recommendation:** Run keyboard and screen-reader checks, automated accessibility scans, and visual checks at mobile/tablet/desktop widths, including both themes.

- **About content component — Low**  
  **Files:** client/src/pages/AboutPage.jsx, client/src/pages/LandingPage.jsx, client/src/App.jsx. About content is rendered from the landing page section and navigation targets /#about; the standalone AboutPage component is not used.  
  **Why it matters:** The unmounted component can drift from the actual home-section content and confuse later maintenance.  
  **Recommendation:** Keep one authoritative About implementation and remove or reuse the unused component only in a separately approved cleanup.

## 3. Missing features or production provisions

- **Deployment, TLS, SPA fallback, and API routing — High**  
  **Files:** project root (no deployment configuration found), client/vite.config.js. No production server/rewrite/HTTPS configuration is committed.  
  **Why it matters:** Direct navigation and refresh on React routes, secure cookies, and frontend-to-API traffic depend on host configuration.  
  **Recommendation:** Add host-specific deployment configuration after selecting a platform; enforce HTTPS, a same-origin API route or explicit production API URL, and SPA fallback.

- **Operational monitoring and recovery procedures — High**  
  **Files:** server/src/app.js, server/src/server.js, README.md. Health/liveness and database readiness endpoints exist, but no structured request logging, error monitoring, backup/restore runbook, or recovery procedure was found.  
  **Why it matters:** Database/file recovery, incident diagnosis, and service health cannot be managed reliably from console output alone.  
  **Recommendation:** Add privacy-safe structured logs/monitoring and documented, tested backup/restore procedures for MySQL and uploaded images.

- **AI image similarity — Low / explicitly deferred**  
  **Files:** server/src/modules/matches/match.service.js, README.md. Conventional matching is implemented; AI/image similarity is explicitly not implemented. This is consistent with the stated phased plan and is not a blocker for the conventional core.

## 4. Bugs and technical problems

- **A committed report can be reported as failed if matching refresh errors — High**  
  **Files:** server/src/modules/items/item.service.js (createItem, updateItem). Both commit the item/files transaction and clear rollback cleanup tracking before awaiting refreshItemMatches. A matcher/database failure after commit bubbles to the route as an API error even though the report was saved. A user retry can create a duplicate report or repeat an edit.  
  **Why it matters:** The response no longer reflects the committed state, making user actions ambiguous and potentially duplicative.  
  **Recommendation:** Make post-commit matching failure recoverable (for example, report the committed item while logging/retrying matching through a durable job/outbox), or otherwise ensure the response communicates committed state accurately.

- **Migration recovery is not fully idempotent — Medium**  
  **Files:** server/src/database/migrate.js, database/migrations/001–014. Applied migrations are recorded and a MySQL advisory lock prevents concurrent runners, but most migration SQL uses non-idempotent CREATE TABLE/ALTER TABLE; MySQL DDL may commit separately from insertion into schema_migrations. A process interruption between DDL and recording can leave a partially applied migration that fails on retry. Seed migration 004 is also a plain insert.  
  **Why it matters:** Recovery after a failed/interrupted migration may require manual schema inspection and repair.  
  **Recommendation:** Document a tested recovery procedure and make migrations/reconciliation safe for partial application, with explicit compatibility testing against the target MySQL/MariaDB versions.

- **Large matching refresh can be slow — Medium**  
  **Files:** server/src/modules/matches/match.service.js. Refresh considers up to 300 recent opposite reports, and for each candidate performs additional pair lookup/insert work and notifications. It runs synchronously in report create/update/review requests.  
  **Why it matters:** Request latency and database load grow with report volume; this compounds the post-commit error issue above.  
  **Recommendation:** Profile under representative data; batch candidate/pair queries and move recomputation to a durable asynchronous job if needed.

- **Error responses do not expose operational detail to users — Low (intentional security tradeoff)**  
  **Files:** server/src/middleware/errors.js. Unknown server errors become a generic 500 while details are printed to the process console. This avoids leaking internals, but without centralized structured logs correlation is difficult.  
  **Recommendation:** Add request IDs and structured, privacy-safe server-side error logging/monitoring.

## 5. Security vulnerabilities and hardening findings

- **Production cookie safety depends on deployment environment being set correctly — High**  
  **Files:** server/src/modules/auth/auth.controller.js, server/src/config/env.js. The session cookie is httpOnly, SameSite=Lax, and only Secure when NODE_ENV === 'production'; NODE_ENV is not validated against a production-safe configuration.  
  **Why it matters:** A production launch with a missing/typoed environment setting could issue a non-Secure cookie. A cross-site frontend/backend deployment may also not work with SameSite=Lax.  
  **Recommendation:** Validate production environment settings at startup; require HTTPS and secure cookie settings, and choose a deployment topology/cookie policy deliberately.

- **Security headers are incomplete at application level — Medium**  
  **Files:** server/src/app.js, client/index.html, project dependencies. The app disables x-powered-by, uses CORS, and item image responses set a restrictive CSP, but no general Helmet/security-header middleware or equivalent edge policy was found.  
  **Why it matters:** Browser protections such as HSTS, frame restrictions, and a consistent content security policy are not established in application source.  
  **Recommendation:** Define and verify appropriate production response headers at the app or trusted proxy, including CSP compatible with the map/embed and asset origins.

- **Image checks validate signatures, not complete decodability/re-encoding — Medium**  
  **Files:** server/src/modules/items/image-upload.js, server/src/modules/items/item.service.js. Uploads are bounded, MIME declarations must match a basic file signature, filenames are generated, and files are not served as static content. However, signatures alone do not prove the entire file is a well-formed image or remove embedded metadata/polyglot payloads.  
  **Why it matters:** Malformed image data can reach downstream decoders; metadata may retain personal/device information.  
  **Recommendation:** Before production, consider decoding and re-encoding images with a maintained image processing library, strip metadata, and enforce pixel/dimension limits.

- **Rate-limit behavior behind a reverse proxy needs production configuration — Medium**  
  **Files:** server/src/app.js, server/src/modules/auth/auth.routes.js, server/src/modules/items/item.routes.js, server/src/modules/contact/contact.routes.js. Limits use the express-rate-limit default in-process store; the app does not configure Express trust proxy.  
  **Why it matters:** Behind a proxy, IP attribution may be incorrect unless proxy trust is configured safely, and process-local counters do not coordinate across multiple instances/restarts.  
  **Recommendation:** Configure trusted proxy hops precisely and choose a shared limiter store if horizontally scaled.

- **Local development database defaults must not become production credentials — Medium**  
  **Files:** .env.example, server/src/config/env.js. The sample reflects XAMPP root/no-password defaults for local use. Credentials are environment driven and .env is ignored, but production least-privilege credentials are not documented/configured in this repository.  
  **Recommendation:** Use a dedicated restricted production DB account and secret manager; never reuse XAMPP defaults.

**Positive controls verified in source:** parameterized MySQL execution is used throughout reviewed services; public registration cannot request admin; admin routes enforce roles; session tokens are database-revocable; password hashes are not returned; user item mutations enforce ownership; contact submissions and auth attempts have rate limits; upload names do not trust client filenames; React templates render text without a dangerouslySetInnerHTML usage found in the source search.

## 6. UI/UX improvements

- **Automated browser and accessibility coverage — Medium**  
  **Files:** client/package.json, client/src/. No browser test runner/component test setup is listed. Add approved automated and manual checks for navigation, route refresh, forms, focus, reduced motion, both themes, and breakpoints before launch.
- **Theme preference robustness — Low**  
  **File:** client/src/components/ThemeProvider.jsx. Theme initialization directly accesses window.localStorage and window.matchMedia; blocked storage or a non-browser rendering context can throw during initialization. The current Vite SPA is client-rendered, so the latter is not a current runtime failure; storage restrictions can still affect users. Add guarded access and fallback if needed.
- **Map/embed and external-link behavior — Low**  
  **File:** client/src/pages/ContactPage.jsx. Inspect live rendering and keyboard access for the map/embed and ensure remote content does not crowd the contact form on smaller screens. This is not verified in a browser during this audit.
- **Unused page component cleanup — Low**  
  **Files:** client/src/pages/AboutPage.jsx, client/src/pages/LandingPage.jsx. One About implementation should remain authoritative to prevent copy/design drift.

## 7. Performance improvements

- **Move matching recalculation off request path and batch database operations — High**  
  **File:** server/src/modules/matches/match.service.js. Current matching does per-candidate work and is synchronous. Optimize/batch and queue at scale; preserve durable retries and user-visible status.
- **Search scalability — Medium**  
  **File:** server/src/modules/items/item.service.js. Keyword filtering uses case-insensitive LOCATE(LOWER(...)) across title, description, keywords, and location; this is flexible but not index-backed for substring search.  
  **Why it matters:** Search cost can grow with item count.  
  **Recommendation:** Measure query plans and workload; consider MySQL full-text indexes or a dedicated search strategy while preserving expected matching semantics.
- **Single-instance pools/limits need scaling review — Medium**  
  **Files:** server/src/config/database.js, route modules. DB pool is capped at ten connections and rate limits are in-memory. Confirm capacity against expected concurrency and proxy topology before adding instances.

## 8. Production deployment requirements

1. Choose a production host and provide SPA fallback for /contact, /items/:id, and workspace routes, plus a same-origin /api reverse proxy or a configured API base URL. No host configuration is present.
2. Provision a production MySQL-compatible database and least-privilege user; confirm exact MySQL/MariaDB version and run all migrations on a clean disposable database first.
3. Set validated production environment values (NODE_ENV, port, exact CLIENT_ORIGIN, DB credentials, strong JWT secret, session duration); enforce HTTPS, secure cookies, and compatible same-site/CORS behavior.
4. Run server unit tests, integration tests with the real database, frontend production build, API smoke tests, and browser tests on the deployed-like topology.
5. Configure structured logs, monitoring, request IDs, backups, image storage backups, restore drills, and retention/incident processes.
6. Review image decoding/metadata policy, security response headers/CSP, proxy trust and rate-limit store, and privacy/retention policy for claims/contact messages.
7. Perform accessibility, responsive, dark/light, performance, and security scans; resolve findings before accepting production readiness.

## Most important remaining tasks (priority order)

1. **High — Fix the post-commit matching failure behavior** in server/src/modules/items/item.service.js so a committed report cannot be presented as a failed submission.
2. **High — Decide and configure production routing/security** for SPA fallback, /api, HTTPS, NODE_ENV, secure cookies, exact CORS origins, and trusted proxy behavior (client/vite.config.js, server/src/config/env.js, deployment configuration).
3. **High — Execute integration verification** against a disposable XAMPP/MySQL-compatible database: clean migrations, auth, report/image CRUD and ownership, claims, matching, notifications, admin APIs, and contact.
4. **High — Add browser-level verification** for direct URL refresh, responsive layouts, login/register, admin/student restrictions, theme persistence, and key workflows.
5. **Medium — Test interrupted migration recovery** and document how to reconcile partially applied MySQL DDL.
6. **Medium — Assess image decode/re-encode and metadata stripping**, general security headers, and production rate limiting.
7. **Medium — Profile search/matching and optimize before expected data volume requires it.**
8. **Low — Consolidate the unused About component and harden theme storage fallback.**

## Verification record

| Check | Result |
| --- | --- |
| Project structure and key source/configuration/schema review | Completed by source inspection |
| Backend JavaScript syntax (node --check, 31 files) | Passed, 0 syntax failures |
| Frontend production build | Not run; would generate build artifacts and no generated files were to be changed during this audit |
| Backend unit/integration tests | Not run; integration tests require database setup |
| XAMPP/MySQL connection and migrations | Not verifiable; no live local DB credentials/service were inspected or used |
| Browser visual, responsive, and accessibility checks | Not run; no browser session used |
| Deployment behavior/direct refresh | Not verifiable; no deployment host/configuration exists in the inspected project files |

