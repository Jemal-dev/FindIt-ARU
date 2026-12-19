# FindIt@ARU

**A digital lost-and-found workspace for the Arsi University community.**

> Like our star athletes, excelling professionals!

FindIt@ARU helps students, instructors, and university staff report lost belongings, register found items, browse campus reports, and coordinate a safe return. Administrators review reports and claims and maintain the campus directory.

[![React](https://img.shields.io/badge/React-18-149eca?logo=react&logoColor=white)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-6-646CFF?logo=vite&logoColor=white)](https://vite.dev/)
[![Express](https://img.shields.io/badge/Express-4-111111?logo=express&logoColor=white)](https://expressjs.com/)
[![MySQL](https://img.shields.io/badge/Database-MySQL%20%2F%20MariaDB-4479A1?logo=mysql&logoColor=white)](https://www.mysql.com/)
[![JavaScript](https://img.shields.io/badge/Language-JavaScript-F7DF1E?logo=javascript&logoColor=111111)](https://developer.mozilla.org/docs/Web/JavaScript)

**Repository:** [github.com/Jemal-dev/FindIt-ARU](https://github.com/Jemal-dev/FindIt-ARU) · **Author:** [Jemal Seid](https://github.com/Jemal-dev)

## Project overview

FindIt@ARU is a full-stack university lost-and-found application. It provides public browsing for campus reports and authenticated workspaces for submitting and managing reports. Administrators have a separate protected workspace for report verification, claims, user access, campus categories and locations, analytics, contact messages, and system status.

The application uses conventional data-based matching to suggest possible lost/found connections. AI-powered image matching is not implemented.

## Main features

- Register and sign in with session-backed authentication.
- Browse and filter lost and found reports by report type, category, location, keyword, and status.
- Submit lost or found reports with descriptions, dates, and optional photographs.
- Edit or delete your own reports.
- Submit and review ownership claims with privacy controls.
- See possible conventional matches and private notifications.
- Contact support through a validated form; administrators can review submitted messages.
- Use role-protected administrator tools for report review, claims, users, categories, locations, and analytics.
- Use the shared student workspace with role-appropriate labeling for students, instructors, and staff.
- Switch between light and dark appearance themes.

## Roles and workspaces

| Role | Workspace and access |
| --- | --- |
| Student | Shared `/student` workspace, reporting, browsing, own reports, claims, matches, notifications, and profile. |
| Instructor | Shared `/student` workspace with instructor-specific role labeling and the existing authenticated member features. |
| Staff | Shared `/student` workspace with university-staff role labeling and the existing authenticated member features. |
| Admin | Protected `/admin` workspace for report verification, claims, users, campus directory, analytics, contact messages, settings, and profile. |

Server authorization remains authoritative; hiding a link in the client is not used as an access-control mechanism.

## Screenshots and visual assets

Full-page application screenshots are not currently included in the repository. The existing verified artwork below is used by the site; it is shown as artwork, not represented as a screenshot.

| Arsi University branding | Campus hero artwork |
| --- | --- |
| ![Arsi University emblem](client/public/assets/arsi-university-logo-new.png) | ![Campus background artwork](client/public/assets/aru-campus-background.jpg) |

Additional existing hero assets are `client/src/assets/student_1_male.png`, `client/public/assets/student_2_female.png`, and `client/src/assets/between_item_found.png`.

## Technology stack

| Area | Technologies |
| --- | --- |
| Frontend | React 18, Vite 6, JavaScript, React Router, Tailwind CSS, Lucide React |
| Backend | Node.js, Express 4, JavaScript REST API |
| Database | MySQL-compatible server (XAMPP for local development), `mysql2` |
| Authentication | JWT, HTTP-only cookies, database-backed sessions, `bcryptjs` password hashing |
| Uploads | Multer with local development storage under `server/uploads/items/` |
| Tests | Node.js test runner; server unit and database-backed integration tests |

## System architecture

```mermaid
flowchart LR
  Browser[React + Vite client] -->|REST /api requests, cookies| API[Express API]
  API --> DB[(MySQL / MariaDB)]
  API --> Uploads[Local item image storage]
  Migrations[database/migrations SQL] -->|npm run migrate| DB
```

The repository uses a client/server workspace layout:

```text
FindIt-ARU/
├── client/                  # React, Vite, Tailwind application
├── server/                  # Express API, database access, tests
├── database/migrations/     # Ordered SQL schema/data migrations
├── .env.example             # Safe local configuration template
├── package.json             # Root workspace and development scripts
└── README.md
```

## Prerequisites

- Windows 11 (commands below use PowerShell)
- Node.js 20 or newer and npm
- XAMPP with its MySQL/MariaDB service

The project connects to the MySQL-compatible service supplied by XAMPP; it does not require a separate MySQL installation.

## Local installation and database setup

1. Clone the repository and install workspace dependencies from the project root:

   ```powershell
   git clone https://github.com/Jemal-dev/FindIt-ARU.git
   cd FindIt-ARU
   npm.cmd install
   ```

2. Start **MySQL** from the XAMPP Control Panel.

3. Create the database in phpMyAdmin at <http://localhost/phpmyadmin>, or run this SQL in the XAMPP MySQL console:

   ```sql
   CREATE DATABASE findit_aru CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   ```

4. Create the backend environment file from the safe template:

   ```powershell
   Copy-Item .env.example server/.env
   notepad server/.env
   ```

   Set the database values for your XAMPP installation and replace the `JWT_SECRET` placeholder with a private random value of at least 32 characters. A random value can be generated locally with:

   ```powershell
   node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
   ```

   `server/.env` is ignored by Git. Keep credentials and generated secrets out of source control.

5. Apply pending migrations:

   ```powershell
   npm.cmd run migrate --workspace server
   ```

   The migration runner applies ordered files from `database/migrations/`, records completed migrations in `schema_migrations`, and skips migrations already recorded. Migrations are an explicit command; they do not automatically run when the API starts.

### Environment variables

Configure these values in `server/.env`. `.env.example` documents the local development defaults; use private, least-privilege database credentials outside local development.

| Variable | Purpose |
| --- | --- |
| `NODE_ENV` | Runtime mode; use `development` locally. |
| `PORT` | Express API port; defaults to `4000`. |
| `CLIENT_ORIGIN` | Comma-separated exact browser origins allowed by CORS and origin validation. Local defaults are the Vite localhost origins. |
| `DB_HOST` | XAMPP MySQL host; defaults to `localhost`. |
| `DB_PORT` | XAMPP MySQL port; defaults to `3306`. |
| `DB_NAME` | Database name; use `findit_aru`. |
| `DB_USER` | Database account configured in XAMPP. |
| `DB_PASSWORD` | Password for that database account. |
| `JWT_SECRET` | Private signing secret, at least 32 characters; replace the template placeholder. |
| `JWT_EXPIRES_IN_SECONDS` | JWT lifetime in seconds; defaults to `3600`. |

Do not commit `server/.env` or paste its contents into issues or logs.

## Run the application

Ensure XAMPP MySQL is running and migrations have been applied, then start both development servers from the project root:

```powershell
npm.cmd run dev
```

- Frontend: <http://localhost:5173>
- API: <http://localhost:4000>
- API liveness: <http://localhost:4000/api/health>
- API and database readiness: <http://localhost:4000/api/health/ready>

The root script runs the Vite client and Express API together. To run them separately in different terminals:

```powershell
npm.cmd run dev:client
```

```powershell
npm.cmd run dev:server
```

When accessing Vite through a LAN address, add that exact origin to `CLIENT_ORIGIN` in `server/.env` and restart the API.

## Database migrations

Migration files are applied in filename order and are located in `database/migrations/`. They define users and database-backed sessions, categories, campus locations, items and photos, matches, claims, notifications, item review status, active-location status, and contact messages. The runner also maintains a `schema_migrations` table to track applied files.

Run migrations from the project root with:

```powershell
npm.cmd run migrate --workspace server
```

Back up the database before applying migrations to any database containing important records.

## Authentication and security

- Passwords are hashed with `bcryptjs`; plaintext passwords are not stored.
- JWTs are delivered in HTTP-only cookies, with database-backed sessions supporting revocation.
- Public registration cannot grant the `admin` role.
- Protected API routes enforce authentication, and privileged routes enforce administrator roles on the server.
- Item updates and deletion enforce ownership; database queries use parameterized values.
- User inputs and item images are validated server-side. Image uploads are limited by supported formats, file signatures, size, and count; filenames are generated by the server.
- Mutating requests use origin validation; CORS allows configured client origins with credentials.
- Rate limits protect selected authentication, item, and contact endpoints.
- Local uploaded images are stored under `server/uploads/items/` and that directory is excluded from Git. Persistent object storage is not configured by this repository.

## Tests and build checks

Run the frontend production build and backend syntax checks from the project root:

```powershell
npm.cmd run build
npm.cmd run check
```

Run unit tests:

```powershell
npm.cmd run test --workspace client
npm.cmd run test --workspace server
```

Database-backed integration tests require a configured XAMPP database with migrations applied:

```powershell
npm.cmd run test:integration --workspace server
```

## Potential future improvements

These are future directions, not features currently implemented:

- Optional AI image-similarity suggestions after the conventional matching workflow is established.
- Persistent object storage for uploaded item photographs in a hosted deployment.
- Production deployment configuration, monitoring, and operational backup/recovery procedures.
- Automated browser-level and accessibility testing.

## Author and repository

- **Author:** [Jemal Seid](https://github.com/Jemal-dev)
- **GitHub repository:** [Jemal-dev/FindIt-ARU](https://github.com/Jemal-dev/FindIt-ARU)
