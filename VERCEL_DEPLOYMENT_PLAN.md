# FindIt@ARU — Vercel Deployment Compatibility Plan

**Scope:** read-only source investigation and deployment plan. No application files, configuration, database schema, or data were changed. This plan reflects the repository as inspected on 2026-12-19. Platform-specific statements are linked to current Vercel documentation.

## Recommendation

Deploy the frontend and API as **one Vercel project from the repository root**, using the same public origin for the React app and `/api` endpoints. Build the Vite client as a static site and expose the existing Express `app` through a Vercel Node.js Function adapter. Keep MySQL as the system of record, but connect it over the network to a production MySQL-compatible service; local XAMPP is not a production database endpoint.

Use durable **private object storage** for uploaded item images. Vercel Blob private storage is a compatible option. Keep image access checks in the existing API route so pending item photographs remain visible only to their reporter and administrators. Do not use public blob URLs for images whose visibility is currently restricted.

Vercel documents Express as deployable as a Function, and its SPA guidance requires a rewrite to `index.html` for browser-history deep links. Its function filesystem is read-only apart from temporary `/tmp`, which is not persistent. [Express on Vercel](https://vercel.com/docs/frameworks/backend/express), [Vite SPAs on Vercel](https://vercel.com/docs/frameworks/frontend/vite), [Vercel Function runtimes](https://vercel.com/docs/functions/runtimes)

## 1. Architecture and Vercel project settings

### Recommended one-project configuration

| Setting | Value |
| --- | --- |
| Repository | Existing FindIt-ARU repository |
| Vercel Root Directory | Repository root (`.`), not `client/` or `server/` |
| Framework preset | Other / manual build configuration if Vercel does not detect the workspace Vite app |
| Install command | `npm install` at the repository root (uses npm workspaces and root lockfile) |
| Build command | `npm run build --workspace client` |
| Output directory | `client/dist` |
| API runtime | Node.js Vercel Function, using a small adapter that exports the existing Express `app` |
| API URL | Same-origin `/api/...`; no production API base URL needed by the browser |
| SPA fallback | Requests for non-API client routes such as `/contact`, `/items/123`, and `/admin/settings` must serve `client/dist/index.html` |

Vercel's output directory is relative to the configured project root. The project is an npm-workspace monorepo, so using `client/` as the project root would put the server outside the project build context. Vercel supports separate projects for monorepo directories, but that is less suitable here because authentication currently uses an HTTP-only, host-only cookie and the client uses relative same-origin API paths. [Build settings](https://vercel.com/docs/deploy-button/build-settings), [Monorepos](https://vercel.com/docs/monorepos)

### Required routing behavior (configuration is not created in this task)

The eventual project configuration must:

1. Route `/api` and every `/api/...` request to the Express Function before any frontend fallback.
2. Route all remaining paths to the built Vite `index.html`, while allowing real static assets to resolve normally.
3. Avoid rewriting API 404s to `index.html` (that would make frontend JSON parsing report confusing errors).
4. Preserve query strings and HTTP methods/body for API requests.

Vercel defines rewrites in root-level deployment configuration, and its Vite docs specifically note that browser-history SPA deep links need an `index.html` rewrite. [Rewrites](https://vercel.com/docs/routing/rewrites), [Vite on Vercel](https://vercel.com/docs/frameworks/frontend/vite)

### One project vs. separate projects

**One project is recommended.** It gives the app a single origin, keeps `credentials: 'include'` and the `/api` cookie path straightforward, and avoids cross-origin CORS and SameSite cookie complications. Separate frontend/backend Vercel projects are possible, but would require an explicit frontend API base URL, exact CORS origins, careful cookie-domain/custom-domain decisions, and compatible same-site hosting. Separate default `*.vercel.app` project domains are not a drop-in replacement for the current relative API calls and cookie behavior.

## 2. Express backend compatibility

### What is already compatible

- `server/src/app.js` exports an Express application as a named export (`app`) and mounts the API routers and middleware without starting a listener. This is a useful serverless boundary.
- API routes are already grouped under `/api`, which fits a same-origin Function route.
- `server/src/server.js` is a local long-running server entry: it validates the runtime environment, performs a database readiness check, calls `app.listen()`, and closes the pool on process signals.

### Required code changes before deployment

1. Add a Vercel entry/adapter at the repository root (for example, under `api/`) that imports `app` from `server/src/app.js` and exports it in the form Vercel's Express integration detects. Do **not** import `server/src/server.js` from a Function: it calls `listen()`, does startup work intended for a persistent process, and installs process signal handlers.
2. Validate required production environment configuration in the Function execution path. Currently `assertRuntimeEnvironment()` is called only from `server/src/server.js`; importing `app.js` does not call it. Missing `JWT_SECRET` can therefore reach runtime token operations rather than fail clearly at deployment/function startup. Extend production validation to require DB host, database, user/password as appropriate for the chosen provider, TLS policy, and the exact production origin. Keep local defaults for local development only.
3. Confirm the Functions accept the app's multipart API routes and preserve Express request/response behavior. Vercel officially supports Express as a Function; the app still needs a Vercel-recognized entry point/export. [Express app exports](https://vercel.com/docs/frameworks/backend/express)
4. Do not call `database.end()` after each request. The current pool is module-scoped, so it can be reused within a warm Function instance. Avoid pool teardown per invocation. Tune maximum connections per instance for the selected database provider and Vercel concurrency.

### Serverless operational differences

The process may scale to multiple instances and may be reused between invocations. In-memory process state is not a durable shared store. Startup code should be safe under cold starts and module reuse; database connections, rate limits, and uploaded objects must not assume one permanent process.

## 3. Frontend routing and API URL behavior

Inspected files: `client/vite.config.js`, `client/src/lib/api.js`, `client/src/App.jsx`, `client/src/main.jsx`.

- `client/vite.config.js` proxies `/api` to `127.0.0.1:4000` only while running Vite locally. This proxy does not exist in the production static bundle, nor is it needed when Vercel routes `/api` to the same project Function.
- `client/src/lib/api.js` uses relative request paths and `credentials: 'include'`. This is already aligned with the recommended same-origin architecture. Do not point it to the local API in production.
- `client/src/App.jsx` uses React Router with routes including `/contact`, `/items`, and `/admin/settings`, plus a wildcard not-found route. `client/src/main.jsx` uses `BrowserRouter`.
- Vercel must provide the SPA fallback so refreshing a deep link serves `index.html`; the current repository has no `vercel.json` or equivalent deployment routing file.
- No `VITE_API_BASE_URL` is currently required for a one-project same-origin deployment. If the projects are split, add a build-time `VITE_API_BASE_URL` and change `api.js` deliberately; update backend CORS origins and cookie configuration too.

## 4. Database and connection pooling

Inspected files: `server/src/config/database.js`, `server/src/config/env.js`, and `database/migrations/`.

- The current database driver is `mysql2/promise`; the schema includes database-backed `auth_sessions` and existing item, image, match, claim, notification, and contact tables. **No schema change is required for this hosting move.** Existing migrations/data should be preserved.
- The pool is created at module scope with `connectionLimit: 10`, `queueLimit: 0`. Module scope can reuse a pool in a warm instance, but each concurrent/cold Function instance can create another pool. At scale this can exhaust the database's connection quota, especially with ten connections per instance and an unbounded queue.
- Before deploy, set a connection limit based on the database's connection quota and expected serverless concurrency, add connection timeouts, and use the provider's pooling/proxy option if available. Confirm the provider permits Vercel network connections, TLS, and its IP allowlist/egress model. These capabilities cannot be verified from this repository because the production database provider is not specified.
- `DB_HOST` currently defaults to `localhost`, and local development defaults include a local XAMPP-style user/password setup. A Vercel Function's `localhost` is the Function runtime, not the developer's PC or XAMPP. Production DB values must be explicitly set in Vercel.
- Keep migrations as a separate, reviewed, one-time release operation. Do not run the migration runner on each Function invocation or deploy automatically against production without backup and migration review.

## 5. Image uploads and persistent storage

Inspected files: `server/src/modules/items/image-upload.js`, `server/src/modules/items/item.service.js`, `server/src/modules/items/item.controller.js`, `database/migrations/007_create_item_images.sql`, `client/src/components/items/ReportForm.jsx`.

### Current approach and incompatibility

- Multer stores incoming images in memory, allows up to **4 images × 5 MiB each**, and validates the image signature against its declared MIME type.
- `item.service.js` writes image bytes to `server/uploads/items` with generated UUID filenames; `item_images.storage_key` stores the filename. Reads use a safe resolved path and `response.sendFile()`; deletes unlink local files.
- That directory is not durable Vercel storage. Vercel Function runtimes have a read-only filesystem except for temporary scratch space, which is not persistent across invocations/instances. A report can point to an image unavailable to another instance or after redeployment. [Function filesystem](https://vercel.com/docs/functions/runtimes)
- Vercel documents a **4.5 MB default Function request and response body limit**. The current multi-image multipart upload can exceed this before Multer receives it. Current Vercel documentation describes a 20 MiB request-body beta under specific Pro/Enterprise and Fluid Compute settings; the four 5 MiB files plus multipart overhead can still exceed 20 MiB. Do not rely on that beta as the solution. [Function limits](https://vercel.com/docs/functions/limitations), [20 MiB request-body beta](https://vercel.com/changelog/vercel-functions-now-support-request-bodies-up-to-20mib)

### Recommended storage adaptation (no schema changes)

- Replace local disk writes/reads/deletes with an object-storage adapter, preferably a **private** Vercel Blob store or an equivalent private S3-compatible store.
- Keep `item_images.storage_key` as the opaque object key; its existing 48-character column can hold the UUID-based key. Keep MIME type and file size metadata in the existing columns.
- Preserve the current `/api/items/images/:imageId` authorization check, including pending image privacy. For private Blob, the API can fetch/stream a blob only after checking the database row and current viewer, or issue a narrowly scoped short-lived signed URL only after the same access check. Do not expose arbitrary object keys or public URLs that bypass item review/ownership checks. Vercel documents private Blob storage specifically for content requiring application authorization. [Private Blob storage](https://vercel.com/docs/vercel-blob/private-storage)
- Use direct browser-to-Blob upload for image bytes to avoid routing large multipart bodies through a Function. The server must issue/validate upload authorization, enforce image type/size/count policy, validate uploaded object contents/metadata before associating it with a report, and clean up orphaned objects if the database transaction fails. The existing server-side signature validation must not be silently dropped. Vercel recommends direct uploads for larger uploads and provides server-issued upload tokens. [Blob uploads](https://vercel.com/docs/vercel-blob), [Blob SDK](https://examples.vercel.com/docs/vercel-blob/using-blob-sdk)
- Existing create/update transaction boundaries span SQL plus filesystem writes. Object storage is not part of the MySQL transaction. Implement compensating cleanup and safe retry/orphan handling; keep the prior reliable report-success behavior (database commit as success) intact.

The image visibility/cache behavior also needs review: `serveImage()` sets `Cache-Control: public, max-age=3600, immutable` even for pending images after authorization. For pending owner/admin-only images, use private/no-store semantics; approved public images may retain public caching. This is a security/privacy risk when shared caches are involved.

## 6. Authentication, cookies, and security

### Existing protections verified in source

- Session cookies are HTTP-only, `SameSite=Lax`, `Path=/api`, and set `Secure` when `NODE_ENV === 'production'` (`server/src/modules/auth/auth.controller.js`). JWT verification restricts to HS256 and authenticates against the database session and active user (`server/src/middleware/authenticate.js`).
- CORS allows configured exact client origins and credentials (`server/src/app.js`); state-changing routes use `requireAllowedOrigin`, and admin routes use authentication and role authorization. The frontend API includes cookies.
- `x-powered-by` is disabled; Express JSON bodies have a 16 KiB limit; uploads have count/size/MIME/signature checks; SQL in the inspected item service uses parameterized statements.
- Auth, item browse/write/upload, and contact submission routes have rate limiters.

### Production items to address or verify

| Finding | Priority | Deployment action |
| --- | --- | --- |
| Origin guard and CORS intentionally allow requests with no `Origin` header (`!origin`). | Medium | Decide whether browser cookie-mutating routes should reject missing Origin and/or validate Fetch Metadata headers. Preserve legitimate non-browser clients if needed; do not remove current checks. |
| `express-rate-limit` uses its default in-memory store in the inspected route files. | High | Replace or supplement with a shared rate-limit store before relying on limits across scaled Function instances. Current per-process counters do not provide a global limit. |
| `app.js` disables `x-powered-by` but does not configure a general security-header middleware or HSTS/CSP policy. | Medium | Define production security headers at Vercel routing or Express. Add HSTS only once HTTPS/custom-domain behavior is verified; set CSP compatible with current UI/assets. |
| `trust proxy` is not configured. | Medium | Confirm how Vercel forwards client IP/proto; configure the narrowest supported trust-proxy policy so secure URL generation and IP-based limits use the real client without trusting arbitrary forwarded headers. Test on deployment. |
| Cookie `Secure` depends on `NODE_ENV`, but the current required-env assertion only checks JWT secret and runs only in `server.js`. | High | Ensure production Function runtime sets production mode and performs startup validation in the Function path. Verify `Set-Cookie` includes Secure and HTTPS requests send it correctly. |
| There is no TLS option in `createPool` configuration. | High | Configure provider-required MySQL TLS and certificate verification in production; verify DB network/firewall access and connection cap. |
| `serveImage()` uses public cache headers for images even when the DB access rule allows only the owner/admin. | High | Use private/no-store for non-approved images and test cache behavior through the actual Vercel URL/CDN. |
| No general security header/deployment routing config is present in the repository. | Medium | Add and verify routing/header configuration only in an approved implementation step. Vercel edge defaults cannot be inferred from source files and must be checked after deployment. |

No actual deployed TLS, Vercel edge headers, provider network rules, or production cookie behavior can be verified from local source. API authorization is enforced in the backend and must remain so; frontend route guards are not a substitute.

## 7. Deployment-related files

### Existing files to preserve/use

- `package.json` — root workspaces and build script.
- `package-lock.json` — workspace dependency lock (install at repository root).
- `client/package.json` — Vite build script.
- `client/vite.config.js` — local-only `/api` development proxy; no production URL rewrite.
- `client/src/lib/api.js` — relative same-origin requests with credentials.
- `client/src/App.jsx` and `client/src/main.jsx` — BrowserRouter routes that need SPA fallback.
- `server/src/app.js` — Express app and `/api` router mounting.
- `server/src/server.js` — local standalone listener; keep for local development, do not use as a serverless adapter.
- `server/src/config/env.js`, `server/src/config/database.js` — production environment validation and MySQL pool need serverless-aware changes.
- `server/src/modules/items/image-upload.js`, `item.service.js`, `item.controller.js` — upload/storage, image reading, and cache logic need adaptation.
- `server/src/modules/auth/auth.controller.js`, `server/src/middleware/origin-guard.js`, route files — cookie, origin, rate-limit and proxy behavior need production verification.
- `database/migrations/` — preserve as-is; no schema migration is proposed for this deployment plan.

### Files/configuration that would need to be added or modified in a later approved implementation

- Add root `vercel.json` (or equivalent Vercel project routing settings) for build/output, API Function routing, SPA fallback, and selected response headers.
- Add a root Vercel Function adapter entry that exports the existing Express app.
- Modify server env validation/database config for production-required values, TLS, and safe serverless pool limits.
- Modify image upload service/controller and client upload flow to use private persistent object storage while keeping DB schema and existing access rules.
- Modify rate-limit configuration to use shared storage and configure trusted proxy behavior.
- Potentially add a production environment template/documentation section; never commit actual production secrets.

No `vercel.json`, `.vercelignore`, Dockerfile, or alternative deployment configuration was found in the repository during inspection. `.gitignore` excludes `.env`, `.env.*` (except `.env.example`), `server/uploads/`, `client/dist/`, and `node_modules/`. The only environment template is root `.env.example`; it contains local-development defaults/placeholders and is not suitable to copy unchanged into Vercel production settings.

## 8. Required Vercel environment variables

Set values in Vercel Project Settings for **Production, Preview, and Development separately** as appropriate. No secret values belong in source control, frontend `VITE_*` variables, or this document.

| Variable | Required | Notes |
| --- | --- | --- |
| `NODE_ENV` | Production runtime must be `production` | Required for current cookie `Secure` behavior. Confirm actual Function runtime value. |
| `JWT_SECRET` | Yes | Private random secret, at least 32 characters under current validation; use a production-only value and rotate through a planned session invalidation process. |
| `CLIENT_ORIGIN` | Yes | Exact deployed browser origin(s), comma-separated only if multiple. No wildcard. With one same-origin project, use its production origin and appropriate preview origins only where intended. |
| `DB_HOST` | Yes | External reachable MySQL-compatible provider hostname; never `localhost`/XAMPP from Vercel. |
| `DB_PORT` | Yes | Provider port, commonly 3306; use provider value. |
| `DB_NAME` | Yes | Existing production database name (currently `findit_aru`); do not point production at the local development DB. |
| `DB_USER` | Yes | Least-privilege application database user. |
| `DB_PASSWORD` | Yes | Secret database password. |
| `JWT_EXPIRES_IN_SECONDS` | Optional | Current default is 3600; choose explicitly if production session duration should differ. |
| `BLOB_READ_WRITE_TOKEN` or Vercel Blob OIDC integration | Required if Vercel Blob is selected | Prefer the Vercel-connected private Blob/OIDC flow where available. Keep credentials server-side only. |
| `VITE_API_BASE_URL` | Not needed in recommended one-project design | Only needed if frontend/backend are separated; it is compiled into public browser assets, so it must never contain a secret. |

`PORT` is for the local `app.listen()` server and is not the Function's API URL. Do not configure Vercel Functions to rely on the app binding a fixed port. The Function adapter uses the platform request handler.

## 9. Deployment procedure and verification checklist

This is a future deployment checklist, not an instruction to deploy now.

### Before connecting/deploying

1. Back up the existing production database and confirm the actual provider, MySQL compatibility/version, connection quota, TLS, inbound networking, and allowlist requirements.
2. Provision the Vercel project with repository root selected. Confirm the root lockfile/workspaces install and the specified client build command produces `client/dist`.
3. Provision private object storage and establish the upload authorization, signature-validation, database association, cleanup, and private image-read design. Verify no old local-disk path is used in production.
4. Implement the Express Function adapter and routing in a reviewed change. Ensure API rewrites are evaluated before SPA fallback and `/api` errors remain JSON.
5. Configure the environment variables above in the correct Vercel environments; verify no local `.env` or uploaded media is committed.
6. Tune DB pooling and shared rate limiting to deployment/provider capacity. Configure verified proxy and security-header behavior.
7. Build and test locally with production-mode configuration without using production credentials; run backend tests, frontend tests/build, and image tests against a disposable storage/database environment.
8. Apply no database migrations unless a separately reviewed schema change is required. This plan proposes none.

### After a preview deployment

1. Check `/api/health` and `/api/health/ready` (the latter should report database connectivity).
2. Direct-load and refresh `/`, `/contact`, `/items`, `/items/<real-id>`, `/login`, `/register`, `/student`, and `/admin/settings`; confirm SPA paths return the app while unknown API paths return JSON 404s.
3. Test register/login/logout/current-user using HTTPS and inspect cookie attributes (`HttpOnly`, `Secure`, `SameSite=Lax`, `Path=/api`). Confirm sessions persist across requests and logout revokes them.
4. Confirm a student is denied admin APIs and an administrator can access allowed admin APIs; test same-origin writes, rejected foreign Origin, and intentional handling of missing Origin.
5. Test report create/update with no images, one image, four near-limit images, invalid MIME/signature, over-limit files, storage failure, SQL failure, and cleanup behavior. Confirm successful report commits remain successful if post-commit matching refresh fails.
6. Test image access for approved reports, pending owner, pending administrator, and unrelated user. Inspect response caching and verify the object URL cannot bypass authorization.
7. Test rate limits across multiple Function instances or concurrent requests and verify counters are shared as intended.
8. Inspect Vercel build/function logs, response headers, database connection count, timeouts, and storage errors. Test on mobile and desktop after deployment.
9. Only after preview sign-off, promote to production and monitor function errors, DB pool saturation, upload failures, and login/session rates.

## 10. Risks and open questions

| Risk / unknown | Priority | Why it matters / resolution |
| --- | --- | --- |
| Local image filesystem is nonpersistent on Vercel | Critical | Existing reports/images would lose availability across instances/deploys. Migrate storage behavior to private object storage while preserving existing DB keys/data and access checks. |
| Function request payload is smaller than current multi-image allowance by default | High | Multipart requests may be rejected before Express. Use direct-to-object-store uploads; avoid relying on plan-specific body-limit beta. |
| Production database provider and networking are unspecified | High | Cannot verify Vercel connectivity, TLS, connection quota, or allowlist. Confirm provider and test from a Vercel preview Function. |
| One pool may be created per warm/cold Function instance | High | Existing 10-connection pool can multiply with scale. Tune limits or use provider pool/proxy. |
| Per-process rate limit state is not global | High | Limits can be bypassed by scaling/restarts. Use a shared store. |
| Admin/owner-only image response marked public cache | High | Shared cache may retain content after an authorized fetch. Change private cache policy for restricted images and verify at edge. |
| Production env validation bypassed by an adapter importing only `app.js` | High | Missing secrets/config may fail late or insecure cookie settings may result. Validate in the deployed entry path. |
| Cross-origin split deployment would complicate cookies/CORS | Medium | Relative `/api` currently assumes same origin. Prefer one project; if split, explicitly redesign origins/cookies and test. |
| Security headers, HSTS and trusted proxy behavior are not configured in source | Medium | Verify actual Vercel edge behavior and explicitly set policy after compatibility testing. |
| Preview origins and cookies need policy | Medium | Allowing every preview domain is unsafe; enumerate intended origins or use a controlled preview workflow. |
| Vercel Blob store access mode/integration details are not provisioned | Medium | Private Blob is suitable, but availability/configuration and billing depend on the selected Vercel account/project. |

## Verified vs. not verifiable locally

**Verified from source:** the API uses cookie-backed database sessions; API calls are relative; the Express app is exported separately from local startup; the database pool is module-scoped with ten connections; item images are written/read/deleted from local disk; multipart upload accepts four images up to five MiB each; no Vercel configuration is present; client routes use browser history; CORS/origin guard and role checks exist.

**Not verifiable from this repository:** production MySQL vendor/network/TLS policy, Vercel account plan/runtime settings, actual production domains and Vercel edge headers, production secrets, whether the Vercel Blob integration is enabled, and deployment behavior before a preview deployment.
