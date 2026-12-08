# Project plan

Status and remaining work, compared against the spec (`TZ-CRM-School.pdf`). One day = 4–8 hours of work.

## Done

**Backend (`app/`, Express + TypeScript + Mongoose)**
- Server setup: Express config, error handling, env validation
- Auth: sign-in, token refresh (single use), sign-out, `GET /auth/me`; tokens stored in the DB, bans apply immediately
- Roles `admin` / `manager`; super admin `admin@gmail.com` / `admin` seeded on startup
- User and order models, allowed values for status / course / course type / course format
- `GET /orders`: 25 per page, sort by any column with `?order=±field`, default `-id`
- 30-minute action token type exists (not used yet)

**Frontend (`web/`, React 19 + Vite + Tailwind)**
- Login page, routing, role-based redirects
- Automatic token refresh on 401
- Header: user name, Admin button (admins only), Logout
- Orders table with click-to-sort headers, `?page` / `?order` in the URL; simple Prev/Next paging
- Admin and Activate pages are placeholders

**Infrastructure**
- Docker Compose (MongoDB, API, nginx frontend), README setup steps

## Missing
- Cloud MongoDB cluster (spec requires it; only local Docker DB now)
- Orders dump: imported into the local Docker database; not yet into Atlas

## Day-by-day plan

- [ ] **Day 1 — Data and paginator.** Create a MongoDB Atlas cluster and import `orders.dump`. Check real field names and types (`created_at`, `manager`, `group`). Run the app against it end to end. Replace Prev/Next with the §4.1 paginator (all 4 visual modes).
  - [x] Dump analysed: a mongosh script with 500 orders, no `id`, `already_paid` instead of `alreadyPaid`, empty strings, no `manager` / `group`, `status` / `sum` / `already_paid` always null
  - [x] `npm run import:orders` (normalizes the dump; validated offline: all 500 pass the schema)
  - [x] 4-mode paginator, out-of-range `?page` opens the last page
  - [ ] Create the Atlas cluster and put its URI in `app/.env` (needs your account)
  - [ ] Run the import and click through the app (blocked on Docker / Atlas)
  - Decision for day 2: the dump has no `manager` / `group` data, so they can be stored as refs (user id / group id) from the start
- [ ] **Day 2 — Backend filters (§8).** All 12 filter fields: text fields match anywhere, case-insensitive; enum filters, age, start/end date range, `my=true`. Decide how `manager` and `group` are stored (strings from the dump vs. refs to users / groups). Add indexes.
  - [x] `manager` → ref to `users`, `group` → ref to the new `groups` collection (name unique, case-insensitive); `GET /orders` returns them populated
  - [x] All 12 filters + `my` in `GET /orders` (validated with zod; bad values → 400); `status=New` also matches `null`; regex input is escaped
  - [x] Sorting by `manager` / `group` sorts by surname / group name
  - [x] Indexes: `created_at`, `manager + id`, `group`, `status`, `course`
  - [x] `orderService.buildFilter` is shared, ready for the Excel export (day 4)
  - [x] Frontend table shows manager surname / group name
  - [ ] Test against a real database (blocked on Docker / Atlas)
- [x] **Day 3 — Frontend filter panel.** Debounced text inputs, dropdowns, date pickers, all synced to the URL. My checkbox, reset button, refresh button.
  - [x] `FilterPanel`: Name / Surname / Email / Phone / Age debounced (500 ms); Course, Course format, Course type, Status, Group dropdowns; Start / End date pickers (each limits the other)
  - [x] Every filter lives in the URL (`?name=…&status=…&my=true`); a change resets `page` and replaces the history entry; back button / Reset update the inputs
  - [x] My checkbox, Reset (keeps the sort order), Refresh (reloads the current page)
  - [x] Fixed: two quick filter changes no longer drop one of them (the URL is read live, not from the last render)
  - [x] Checked in the browser against a mock API; not yet against a real database
- [x] **Day 4 — Groups and Excel.** List groups, add group with a unique name. Excel export respecting current filters; authenticated download button.
  - [x] `GET /groups` (sorted by name), `POST /groups { name }` → 201, a duplicate (any case) → 409
  - [x] `GET /orders/excel`: same filters and sort as `GET /orders`, all matching rows, streamed with exceljs (table columns + utm + msg)
  - [x] Excel button downloads with the Bearer token (refreshes it on 401) and keeps the server's file name
  - [x] Group filter dropdown is filled from `GET /groups`; the ADD GROUP button comes with the edit form (day 7)
  - [x] Excel writer checked offline with sample orders; not yet against a real database
- [x] **Day 5 — Backend editing rules (§6–7).** Comments (author, date, text). Shared ownership check: only the assigned manager, or anyone if unassigned, may change an order. A comment assigns the manager and sets status to In work if it was null / New. Edit endpoint with validation; status New frees the order.
  - [x] `comments` collection (order, author, text, createdAt), indexed by order + date; `GET /orders/:id/comments` returns the history oldest first with the author's name / surname
  - [x] Ownership check is the update filter itself (`manager` is null or the current user), so check and write are one atomic step; someone else's order → 403 (admins included), unknown id → 404
  - [x] `POST /orders/:id/comments { text }` → 201 `{ comment, order }`; assigns the author and turns null / New into In work
  - [x] `PATCH /orders/:id`: all 12 form fields optional, an empty value clears the field, unknown fields / empty body → 400; email, phone, age, money and enum values validated; group by id (unknown group → 400); returns the updated order
  - [x] Status New (or none) after an edit frees the order (`manager` → null); any other status keeps it with the editor
  - [x] `GET /orders/:id` (one order, populated like the list)
  - [x] Validators checked offline; endpoints not yet run against a real database (no Docker / Atlas here)
- [x] **Day 6 — Frontend expanded row.** Click an order to show Message, UTM, comment history and a comment form; form disabled for others' orders; table refreshes after a comment.
  - [x] Click a row to expand it (one at a time, click again to close): Message, UTM, EDIT button, comment history (text, author, date) and a comment form
  - [x] Comment form and EDIT are disabled on someone else's order, with "Assigned to …" as the hint
  - [x] After a comment the row is replaced with the order the API returns (manager, In work status), no page reload
  - [x] The panel stays in the visible part of the screen when the wide table is scrolled sideways
  - [x] Checked in the browser against a mock API; not yet against a real database
- [x] **Day 7 — Edit form (§7).** Modal with all 12 optional fields, group dropdown with ADD GROUP, validation, Close / Submit, error messages.
  - [x] `EditOrderModal`: fields in the spec's two-column order, dropdowns for Status / Course / Course format / Course type (empty = null)
  - [x] Group dropdown + ADD GROUP (Add / Select); the new group is selected and added to the filter dropdown; a duplicate shows the 409 message
  - [x] Client-side checks match the API (email, phone, age 0–150, whole-number sums, 50 characters); errors under each field, API errors above the buttons
  - [x] Only changed fields are sent, so old dump values the form would reject are not re-validated; no changes → just closes
  - [x] Close button, Escape or a click outside closes the form; the saved order replaces the table row
  - [x] Fixed: email with spaces around it was rejected (format check ran before trim) in `PATCH /orders/:id`
  - [x] Checked in the browser against a mock API; not yet against a real database
- [x] **Day 8 — Backend admin (§10).** Overall and per-manager statistics by status. Create manager; list managers newest first with paging; ban / unban (also logs the manager out).
  - [x] `/admin/*` is admin-only (403 for managers)
  - [x] `GET /admin/statistics` → `{ total, In work, New, Agree, Disagree, Dubbing }`; no status counts as New
  - [x] `POST /admin/managers { email, name, surname }` → 201 inactive manager without a password; taken email → 409
  - [x] `GET /admin/managers?page=1`: managers only (no admins), newest first, 10 per page, each with the same statistics for their orders (one aggregation per page)
  - [x] `PATCH /admin/managers/:id/ban` removes all the manager's tokens; `/unban` lifts it; admins or unknown ids → 404
  - [x] Validators checked offline; endpoints not yet run against a real database (no Docker / Atlas here)
- [x] **Day 9 — Frontend admin panel.** Statistics block, Create form (Email, Name, Surname), manager cards with paging.
  - [x] Statistics block in the spec order (total, Agree, In work, Disagree, Dubbing, New) with the Create button
  - [x] `CreateManagerModal`: Email / Name / Surname, Cancel / Create; same checks as the API (required, email format, 50 characters), a taken email shows the 409 message
  - [x] A new manager opens page 1, where it is at the top
  - [x] Manager cards: id, email, name, surname, is_active, last_login and their own statistics; 10 per page with the §4.1 paginator, `?page` in the URL, an out-of-range page opens the last one
  - [x] Ban / Unban buttons (the API was ready): the card updates in place, a banned card is marked; Activate / Recovery password come on day 10
  - [x] `FormField` moved to `ui.tsx`, shared by both modals
  - [x] Checked in the browser against a mock API; not yet against a real database
- [x] **Day 10 — Activation and recovery (§11).** 30-minute single-use link; Activate / Recovery password buttons copy it to the clipboard. Activate page with Password + Confirm Password, then redirect to login. Test the full flow with a new manager.
  - [x] `action_tokens` collection: a link works only while stored; using it deletes it in the same step (single use), a new link replaces the manager's previous one, MongoDB's TTL index drops expired ones (30 min, `JWT_ACTION_LIFETIME`)
  - [x] `POST /admin/managers/:id/action-token` → 201 `{ token }` (admins only; unknown id or an admin → 404); one endpoint for both buttons
  - [x] `GET /auth/activate/:token` → who the link is for; `POST /auth/activate/:token { password, confirmPassword }` → 204 sets the password, activates the account and signs the user out everywhere; a bad, expired or used link → 400 (not 401, so the frontend doesn't treat it as a sign-out)
  - [x] Password rules: 8–128 characters, no spaces at the start / end, Confirm must match (same checks on the client)
  - [x] Card button is Activate for an inactive manager, Recovery password for an active one; the link is copied (`navigator.clipboard`, or `execCommand` on plain http) and also shown on the card in case the browser blocks the clipboard
  - [x] Activate page checks the link first (an expired / used link shows an error instead of the form), then goes to the login page with a message and the email filled in; a signed-in user (e.g. the admin testing the link) is signed out first
  - [x] Every JWT gets a random `jti`, so two tokens signed in the same second differ
  - [x] Full flow checked in the browser against a mock API (create link → mismatched confirm → activate → sign in as the manager → used link rejected → card shows Recovery password); not yet against a real database
- [x] **Day 11 — Docs (§2.3).** Swagger / OpenAPI docs, Postman collection file in the repo, README rewrite with exact versions and steps for someone outside the Node stack. If MySQL is added, justify it in the README.
  - [x] OpenAPI 3.0 document (`app/src/docs/openapi.ts`) for all 21 endpoints: bodies, responses, error codes, examples; enum values come from the validators' constants
  - [x] Swagger UI at `/docs/` (also `/api/docs/` through nginx; "Try it out" works under both), raw file at `/docs/openapi.json`; Authorize keeps the token across reloads
  - [x] `postman/CRM-School.postman_collection.json`: every endpoint; Sign in / Refresh save the tokens, requests that create something save their ids for the next ones
  - [x] README rewritten: exact versions, a Docker-only quick start (no Node.js), dump import through Docker (`./dumps` is mounted into the API container), Swagger / Postman how-to, troubleshooting; MongoDB only, so no MySQL to justify
  - [x] Swagger UI checked in the browser (no schema errors, requests go to the right base URL); Postman collection and the Docker import command not yet run (no Docker / database here)
- [x] **Day 12 — Testing and buffer.** Compare every feature with `http://bigbird.space:82`; edge cases (expired link, banned manager, bad URL params); bug fixes; check `docker compose up --build` on a clean machine.
  - [x] `docker compose up --build` builds and starts all three services; the API waits for MongoDB and seeds the super admin
  - [x] Dump imported with the README's Docker command: 500 orders
  - [x] 69 end-to-end API checks against the real database through nginx, all passing: sign-in / refresh (single use) / sign-out, every filter and sort, bad query params → 400, Excel export, groups (duplicate in any case → 409), manager lifecycle (create → link → replaced / used / expired link → 400 → activate → sign in), ownership (admin can't take a manager's order), comment → In work, status New frees the order, ban (token, refresh and sign-in all rejected) / unban, statistics, 404 / malformed JSON
  - [x] Fixed: a hand-edited orders URL (`?order=foo`, `?status=Done`, `?page=abc`, reversed dates, repeated params) made the API answer 400 and left the table empty; bad values are now dropped from the request and the URL, valid ones are kept (`web/src/orderQuery.ts`)
  - [x] Reference site: only the login and activate pages are reachable without an account; its activate page shows the form even for a broken link, ours checks the link first
  - [ ] Atlas cluster still not set up (needs your account); everything else now runs against a real database

Notes:
- Total ≈ 12 days (~2½ weeks at 5 days/week); the spec allows 60 days.
- Day 1 is the biggest risk: the dump's real format decides how `manager` and `group` are stored, which affects days 2–8.
- Days 8–10 don't depend on days 2–7 and can be done first.
