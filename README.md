# FindIt@ARU

FindIt@ARU is a university lost and found platform for Arsi University, built with a React/Vite client and an Express/MySQL API.

## FindIt@ARU workflows

The application includes registration and cookie-backed sign-in, profile and password management, public lost/found browsing, item detail pages, authenticated lost/found reporting, owner-only editing/deletion, category/location/keyword filters, local photo uploads, ownership claims, conventional matching, notifications, and administrator account/role management. New reports enter an administrator review queue before public display or matching. Student and administrator dashboards use live MySQL data. Administrators can review reports and claims and manage account roles and activation. The landing page follows the supplied reference with a full-height midnight hero, blue and violet light trails, centered campus headline, dual report actions, and feature cards. It retains the FindIt@ARU name, existing login/register flows, and light/dark theme support. AI image matching is not implemented.

The administrator workspace includes a responsive System Settings page for persisted local appearance preferences, account and password management links, security control information, and live API/database readiness checks. It also provides shortcuts to user access, campus directory, report review, and analytics tools. Settings are restricted to the admin role. The platform health check is read-only and reports current service/database status; no settings are presented as editable unless they are backed by an existing working feature.

The public Contact and Support page accepts validated messages and stores them in MySQL. Messages are rate limited and are visible only to administrators in the Contact messages inbox, where they can be marked read or closed. The phone, email, and Asela location shown on that page are the contact information configured for this project; university-wide contact information links to the official Arsi University website.

## Prerequisites

- Windows 11
- Node.js 20 or newer and npm
- XAMPP with its MySQL/MariaDB service

## Local database setup

1. Install dependencies from the project root:

   ```powershell
   npm.cmd install
   ```

2. Start **MySQL** in the XAMPP Control Panel. The default connection is `localhost:3306`, username `root`, and an empty password. If your XAMPP setup differs, change the values in `server/.env`.

3. Create `findit_aru` in phpMyAdmin at <http://localhost/phpmyadmin> using `utf8mb4_unicode_ci`, or run this in the XAMPP MySQL console:

   ```sql
   CREATE DATABASE findit_aru CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   ```

4. If `server/.env` does not exist, copy the ignored local environment template and edit it:

   ```powershell
   Copy-Item .env.example server/.env
   ```

   Set `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, and `DB_PASSWORD` to match XAMPP. Keep `DB_NAME=findit_aru`. Replace the `JWT_SECRET` placeholder with a private value generated locally:

   ```powershell
   node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
   ```

   `server/.env` is ignored by Git. Never commit it or share its contents.

5. Apply pending schema migrations:

   ```powershell
   npm.cmd run migrate --workspace server
   ```

   The migration runner applies ordered files under `database/migrations/`, records them in `schema_migrations`, and skips migrations already recorded.

## Run

With XAMPP MySQL running and migrations applied:

```powershell
npm.cmd run dev
```

Open <http://localhost:5173>. The API listens at <http://localhost:4000>. If opening the Vite Network URL on another device or through the LAN, append that exact origin to `CLIENT_ORIGIN` in `server/.env` (for example `http://192.168.1.20:5173`) and restart the API. The browser origin must be explicitly allowed; do not use a wildcard. `GET /api/health` checks API liveness and `GET /api/health/ready` checks the database connection.

## Accounts and roles

The existing authentication endpoints remain available: `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, and authenticated `GET /api/auth/me`. Registration creates student, instructor, or staff accounts; only trusted provisioning or an administrator can grant the admin role. To initialize the first administrator, register the verified account and promote it once through phpMyAdmin or the MySQL console:

```sql
UPDATE users SET role = 'admin' WHERE email = 'verified-admin@arsiuniversity.edu.et';
```

Users can update their name/email with `PATCH /api/auth/me` and change their password with `POST /api/auth/password`. Password changes verify the current password, store a bcrypt hash, and revoke all other active sessions.

After that, the protected `PATCH /api/admin/users/:userId/role` endpoint can change roles. The last active administrator cannot be demoted.

Administrators can view filtered, paginated campus accounts with `GET /api/admin/users?search=...&role=...&status=...`, and activate or deactivate accounts with `PATCH /api/admin/users/:userId/status`. Deactivation revokes the account's active sessions. An administrator cannot deactivate their own account or the last active administrator.

An authenticated administrator can provision another administrator with `POST /api/admin/users/admin` using `fullName`, `email`, and a 12-character minimum password. This operation is role protected, validates every field server-side, hashes the password with bcryptjs, and never creates a session for the new account.

## Item data

The schema has `categories`, `locations`, `items`, `item_images`, `matches`, `claims`, and `notifications` tables. The category migration adds the fixed reporting vocabulary needed by the form (electronics, documents and IDs, keys, bags and luggage, clothing, books and stationery, accessories, personal items, and other). Campus locations are created from real report submissions and reused from location suggestions; no campus locations or example reports are invented or seeded.

Items have a lost/found type, owner, title, description, keywords, optional coordinates, category, campus location, event date, open/resolved/closed status, and timestamps. Reports are publicly browseable without exposing reporter identity. Create, edit, delete, image removal, and “my reports” actions require authentication and are limited to the owner. Creating or editing an open report triggers conventional matching against recent opposite-type reports using category, shared description and keyword terms, location, and date proximity. Suggestions and scores are stored in `matches`; report owners can accept or dismiss suggestions.

New item reports start with `review_status=pending`; an administrator must approve them before they become public or participate in matching. Existing reports are marked approved by the migration default to preserve their existing visibility. Pending report details and photographs remain visible to their owner and administrators only. Administrators can review the queue at `GET /api/items/review-queue` and approve/reject with `PATCH /api/items/:itemId/review`. The admin campus directory can add or deactivate categories and locations with `/api/admin/catalog`; inactive values no longer appear in report forms.

Found-item owners can receive ownership claims from signed-in users. Claim messages and contact details are private to the claimant, found-item owner, and administrators. The found-item owner (or an administrator) can approve or reject a pending claim; approval resolves the found report and declines other pending claims for that item. Claim and match events create private notifications. Users can review and cancel their own pending claims, and owners can review claims on their found reports.

## Image uploads

Only JPEG, PNG, and WebP images are accepted. Each file is limited to 5 MB and each item to four images. The server checks the file signature against the declared MIME type, ignores the original filename, and writes using a generated UUID name into `server/uploads/items/`. File metadata is stored in MySQL; image data and executable formats are not served as static files. The upload directory is ignored by Git.

## Item API

All endpoints use `/api`. Item IDs are returned as strings to preserve MySQL `BIGINT` precision.

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/items/categories` | Public | Active report categories |
| `GET` | `/api/items/locations?q=...` | Public | Existing campus location suggestions |
| `GET` | `/api/items` | Public | Paginated lost/found reports with filters |
| `GET` | `/api/items/:itemId` | Public | Item detail |
| `GET` | `/api/items/images/:imageId` | Public | Safely served validated image |
| `GET` | `/api/items/mine` | Authenticated | The current user's reports |
| `GET` | `/api/items/mine/:itemId` | Owner | A report the current user may edit |
| `POST` | `/api/items` | Authenticated | Create a lost or found report; multipart photos use field `images` |
| `PATCH` | `/api/items/:itemId` | Owner | Update report details/status and add photos |
| `DELETE` | `/api/items/:itemId/images/:imageId` | Owner | Remove one uploaded photo |
| `DELETE` | `/api/items/:itemId` | Owner | Delete a report and its photos |

Administrator endpoints:

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/admin/settings` | Administrator | Read safe runtime status and configured session/upload security limits |
| `GET` | `/api/admin/contact-messages?status=new` | Administrator | Review paginated contact submissions |
| `PATCH` | `/api/admin/contact-messages/:messageId/status` | Administrator | Mark a message read or closed |
| `GET` | `/api/admin/users` | Administrator | Search and paginate user accounts |
| `POST` | `/api/admin/users/admin` | Administrator | Create a new administrator account |
| `PATCH` | `/api/admin/users/:userId/role` | Administrator | Change a user's role |
| `PATCH` | `/api/admin/users/:userId/status` | Administrator | Activate or deactivate an account and revoke its sessions |
| `GET` | `/api/admin/claims?status=pending` | Administrator | Review ownership claims |
| `PATCH` | `/api/admin/claims/:claimId/review` | Administrator | Approve or reject a pending claim |
| `GET` | `/api/admin/analytics` | Administrator | Read report, account, claim, category, location, and monthly metrics |
| `GET` | `/api/admin/catalog` | Administrator | Read categories and campus locations, including inactive values |
| `POST` | `/api/admin/catalog/category` | Administrator | Add a report category |
| `POST` | `/api/admin/catalog/location` | Administrator | Add a campus location |
| `PATCH` | `/api/admin/catalog/category/:recordId/status` | Administrator | Activate or deactivate a category |
| `PATCH` | `/api/admin/catalog/location/:recordId/status` | Administrator | Activate or deactivate a location |
| `GET` | `/api/items/review-queue` | Administrator | Search report verification views by all, pending, approved, rejected, claimed, or closed status, type, and category |
| `PATCH` | `/api/items/:itemId/review` | Administrator | Approve or reject a report |

## Contact and Support API

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| `POST` | `/api/contact` | Public, rate limited | Validate and save a Contact and Support submission |

Contact message storage is added by migration `014_create_contact_messages.sql`. Apply it with `npm.cmd run migrate --workspace server` before accepting submissions.

Recovery workflow endpoints:

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| `POST` | `/api/items/:itemId/claims` | Authenticated | Submit an ownership claim for a found report |
| `GET` | `/api/claims/mine` | Authenticated | List claims submitted by the current user |
| `GET` | `/api/claims/received` | Authenticated | List claims received on the user's found reports |
| `POST` | `/api/claims/:claimId/cancel` | Claimant | Cancel a pending claim |
| `PATCH` | `/api/claims/:claimId/review` | Found-item owner | Approve or reject a pending claim |
| `GET` | `/api/matches/mine` | Authenticated | List saved possible matches involving the user's reports |
| `PATCH` | `/api/matches/:matchId` | Report owner | Accept or dismiss a suggested match |
| `GET` | `/api/notifications/mine` | Authenticated | List private notifications and unread count |
| `PATCH` | `/api/notifications/:notificationId/read` | Notification owner | Mark one notification as read |
| `PATCH` | `/api/notifications/read-all` | Authenticated | Mark all notifications as read |

List and “my reports” queries accept `reportType=lost|found`, `categoryId`, `locationId`, `status=open|resolved|closed`, `q`, `page`, and `limit` (maximum 40). Keyword filtering searches title, description, and location against MySQL records.

## Verify

Run from the project root:

```powershell
npm.cmd run build
npm.cmd run check --workspace server
npm.cmd run test --workspace server
npm.cmd run test:integration --workspace server
```

Integration tests require the configured XAMPP database and applied migrations. They create uniquely named temporary accounts, lost/found reports, locations, matches, claims, notifications, and a photo through the real API, verify ownership and authorization behavior, then remove test records/files at the end. No fixture data is retained.

## Security

- Passwords remain bcryptjs hashes; JWTs remain in HTTP-only cookies with database-backed revocation.
- Item writes require an active authenticated session, and updates/deletes check ownership in parameterized SQL.
- Claims and notifications are private to their associated users; claim approval is transactional and resolves the found report while declining other pending claims.
- Match suggestions use conventional report data only. Users can respond only when they own one of the two reports.
- Administrator account changes are role protected, deactivate revokes active sessions, and the last active administrator cannot be removed or disabled.
- Request fields, dates, IDs, query filters, upload MIME, file signatures, file count, and file size are validated server-side.
- Upload names are generated server-side and resolved inside the dedicated upload directory; images are returned with `nosniff` and a restrictive content policy.
- Item browse/write endpoints use rate limits, and state-changing requests enforce the configured client origin.
- API responses omit reporter email, password data, disk paths, and original upload filenames.
