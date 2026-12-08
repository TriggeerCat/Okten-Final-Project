# CRM Programming School

A CRM for processing course applications (orders), built as the Okten final project. The spec is in `TZ-CRM-School.pdf`.

| Folder / file | What it is |
|---|---|
| `app/` | REST API: Node.js, Express, TypeScript, MongoDB (Mongoose), Zod |
| `web/` | Frontend: React, Vite, Tailwind. In Docker it is served by nginx |
| `docker-compose.yml` | Runs everything: MongoDB, the API and the frontend |
| `postman/` | Postman collection with every API request |
| `dumps/` | Put `orders.dump` here before importing it (the file is not in git) |

API docs (Swagger UI) are served by the API itself: http://localhost:5000/docs/ (see [API docs](#api-docs)).

## Contents

- [Versions](#versions)
- [Quick start with Docker (no Node.js needed)](#quick-start-with-docker-no-nodejs-needed)
- [Environment variables](#environment-variables)
- [Database: Atlas or local](#database-atlas-or-local)
- [Import the orders dump](#import-the-orders-dump)
- [Run without Docker (development)](#run-without-docker-development)
- [API docs](#api-docs)
- [Postman](#postman)
- [API reference](#api-reference)
- [Troubleshooting](#troubleshooting)

## Versions

What you install yourself:

| Tool | Version | Needed for |
|---|---|---|
| Docker Desktop | 4.x with Docker Engine 28+ and Compose v2 (`docker compose`, not `docker-compose`) | Running everything in Docker |
| Node.js | 22 LTS (22.x; the Docker images use `node:22-alpine`) | Only for running without Docker, or importing the dump without Docker |
| npm | 10+ (comes with Node.js 22) | Same as Node.js |
| Git | any | Cloning the repository |

What runs inside (exact versions from the lock files):

| Part | Package | Version |
|---|---|---|
| Database | MongoDB (`mongo:8` image or Atlas) | 8.x |
| API | express | 5.3.0 |
| | mongoose | 9.12.1 |
| | zod | 4.6.7 |
| | jsonwebtoken | 9.0.3 |
| | bcrypt | 6.0.0 |
| | exceljs | 4.4.0 |
| | swagger-ui-express | 5.0.1 |
| | typescript | 6.0.3 |
| Frontend | react / react-dom | 19.3.1 |
| | react-router | 8.5.1 |
| | vite | 8.3.7 |
| | tailwindcss | 4.3.5 |
| | typescript | 7.0.2 |
| Web server | nginx (`nginx:alpine` image) | latest stable |

`npm ci` installs exactly these versions from `package-lock.json`.

**Database choice.** The project uses MongoDB only (the spec allows MongoDB or MySQL, and requires a cloud MongoDB cluster). The orders dump is a MongoDB script, so no MySQL is needed.

## Quick start with Docker (no Node.js needed)

You only need Docker Desktop and Git. The commands below work in PowerShell (Windows), Terminal (macOS) and bash (Linux).

1. Install [Docker Desktop](https://www.docker.com/products/docker-desktop/) and start it. Wait until it says *Engine running*. Check in a terminal:

   ```bash
   docker --version
   docker compose version
   ```

2. Get the code and go into the folder:

   ```bash
   git clone <repository url>
   cd Final-Project
   ```

3. Create the settings file from the example (the defaults work as is for Docker):

   ```bash
   cp app/.env.example app/.env
   ```

   On Windows `cmd.exe`, use `copy app\.env.example app\.env` instead.

4. Build and start everything (the first build takes a few minutes):

   ```bash
   docker compose up --build
   ```

   It is ready when the log shows `Server is listening on port 5000`. Leave this terminal open; `Ctrl+C` stops everything.

5. Open http://localhost:5173 and sign in with `admin@gmail.com` / `admin`.

The orders table is empty until you import the dump. In a **second** terminal, in the same folder:

1. Download [orders.dump](https://raw.githubusercontent.com/OktenSchool/dumps/main/final/orders.dump) and save it as `dumps/orders.dump`.
2. Run:

   ```bash
   docker compose run --rm app node dist/scripts/import-orders.js
   ```

   It prints `Imported 500 orders`. Refresh the browser page.

What runs where:

| URL | What |
|---|---|
| http://localhost:5173 | The app (frontend). Requests to `/api/*` go to the API |
| http://localhost:5000 | The API directly (only from this computer), e.g. for Postman |
| http://localhost:5000/docs/ | Swagger UI. Also at http://localhost:5173/api/docs/ |
| `localhost:27017` | MongoDB (user `admin`, password `verysecretpassword`, database `crm`) |

Useful commands:

```bash
docker compose down            # stop and remove the containers (data is kept in ./mongo-data)
docker compose up --build -d   # start in the background
docker compose logs -f app     # follow the API log
```

To start from an empty database, stop everything and delete the `mongo-data` folder.

## Environment variables

All settings are in `app/.env` (created from `app/.env.example`).

| Variable | Required | Default | Description |
|---|---|---|---|
| `MONGO_URI` | yes | – | MongoDB connection string (local Docker or Atlas cluster) |
| `PORT` | no | `5000` | API port |
| `TRUST_PROXY` | no | `0` | Number of reverse proxies in front of the API (`1` behind nginx) |
| `FRONTEND_URL` | no | `http://localhost:5173` | Allowed CORS origin |
| `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET` / `JWT_ACTION_SECRET` | yes | – | Token secrets; use long random strings outside local development |
| `JWT_ACCESS_LIFETIME` / `JWT_REFRESH_LIFETIME` | yes | – | Token lifetimes in **milliseconds** (example file: 10 minutes / 30 days) |
| `JWT_ACTION_LIFETIME` | no | `1800000` | Activate / recovery link lifetime (30 minutes) |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | no | `admin@gmail.com` / `admin` | Super admin, created on startup if missing |

In Docker, `docker-compose.yml` overrides `MONGO_URI`, `PORT`, `FRONTEND_URL` and `TRUST_PROXY`; the rest comes from `app/.env`.

## Database: Atlas or local

**Option A: MongoDB Atlas (cloud, required by the spec)**

1. Create a free cluster at https://cloud.mongodb.com.
2. Under **Database Access**, add a database user with a password.
3. Under **Network Access**, allow your IP address. Use `0.0.0.0/0` if the whole team needs access.
4. Click **Connect → Drivers** and copy the connection string. Add the database name `crm` before the `?`:
   `mongodb+srv://<user>:<password>@<cluster>.mongodb.net/crm?retryWrites=true&w=majority`
5. Put it into `MONGO_URI` in `app/.env`. To use Atlas from Docker too, also replace `MONGO_URI` under `app.environment` in `docker-compose.yml`.

**Option B: local MongoDB in Docker**

```bash
docker compose up -d database
```

It listens on `localhost:27017`. The default `MONGO_URI` in `app/.env.example` points here. Data is kept in `./mongo-data`.

## Import the orders dump

Download [orders.dump](https://raw.githubusercontent.com/OktenSchool/dumps/main/final/orders.dump) into `dumps/` first.

| How | Command | Imports into |
|---|---|---|
| With Docker | `docker compose run --rm app node dist/scripts/import-orders.js` | The Docker database |
| With Node.js | `cd app`, `npm ci`, `npm run import:orders` | `MONGO_URI` from `app/.env` (local or Atlas) |

The dump is a mongosh script, not a `mongorestore` archive, and its records have no numeric `id`. The import script parses it and assigns ids `1..500` in date order. It also renames `already_paid` to `alreadyPaid`, turns empty strings into `null` and stores `created_at` as a date.

It refuses to import into a non-empty `orders` collection. To replace existing orders, add `--drop`: `npm run import:orders -- --drop`, or `docker compose run --rm app node dist/scripts/import-orders.js --drop`.

## Run without Docker (development)

Needs Node.js 22 and a database (Atlas, or `docker compose up -d database`). Use two terminals.

API, with automatic restart on changes:

```bash
cd app
npm ci
npm run dev
```

Frontend:

```bash
cd web
npm ci
npm run dev
```

Open http://localhost:5173 and sign in with `admin@gmail.com` / `admin`. The Vite dev server forwards `/api/*` to the API on port 5000.

Other scripts:

| Folder | Command | What it does |
|---|---|---|
| `app` | `npm run build` / `npm start` | Compile to `dist/` / run the compiled API |
| `app` | `npm run lint` / `npm run typecheck` | ESLint + Prettier / TypeScript check |
| `web` | `npm run build` | Type check and build to `web/dist/` |

## API docs

Swagger UI (OpenAPI 3.0) is served by the API:

- http://localhost:5000/docs/ (API directly), or http://localhost:5173/api/docs/ (through the frontend)
- The raw OpenAPI file: http://localhost:5000/docs/openapi.json

To try requests in Swagger UI:

1. Open **Auth → POST /auth/sign-in**, click **Try it out**, then **Execute** (the example body is the default admin).
2. Copy `tokens.accessToken` from the response.
3. Click **Authorize** at the top, paste the token (without `Bearer`) and confirm. The token is kept when the page reloads.

The document is in `app/src/docs/openapi.ts`. Allowed values (statuses, courses, sort fields) come from the same constants the validators use.

## Postman

The collection `postman/CRM-School.postman_collection.json` has every endpoint, grouped as Auth, Orders, Groups and Admin.

1. In Postman: **Import** → choose the file.
2. On the collection's **Variables** tab, check `baseUrl` (default `http://localhost:5000`).
3. Run **Auth / Sign in**. It saves the tokens; all other requests use them automatically.
4. When requests return 401 (the access token lives 10 minutes), run **Auth / Refresh**.

Requests save the ids they get (`orderId`, `groupId`, `managerId`, `actionToken`), so the requests in a folder can be run top to bottom. For example in **Admin**: Create manager → Activate or recovery link, then **Auth / Activate link: set password** activates the new manager. To sign in as that manager, set the `email` / `password` variables and run Sign in again.

Postman can also import http://localhost:5000/docs/openapi.json directly.

## API reference

The full description with request and response bodies is in Swagger UI. Short version:

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/health` | – | Health check |
| GET | `/docs/` | – | Swagger UI; `/docs/openapi.json` is the OpenAPI file |
| POST | `/auth/sign-in` | – | `{ email, password }` → `{ user, tokens }` |
| POST | `/auth/refresh` | – | `{ refreshToken }` → new token pair (refresh tokens are single use) |
| POST | `/auth/sign-out` | Bearer | Removes the current token pair |
| GET | `/auth/me` | Bearer | Current user |
| GET | `/auth/activate/:token` | – | Who an activate / recovery link is for: `{ email, name, surname, is_active }`; a bad, expired or used link → 400 |
| POST | `/auth/activate/:token` | – | `{ password, confirmPassword }` (8–128 characters, must match) → 204. Sets the password, activates the account, signs the user out everywhere and uses up the link |
| GET | `/orders?page=1&order=-id` | Bearer | Orders, 25 per page, sorted by `order` (`-` = DESC), with optional filters (below) |
| GET | `/orders/excel?order=-id` | Bearer | All orders matching the same filters and sort, as an `.xlsx` file |
| GET | `/orders/:id` | Bearer | One order (`:id` is the order's `_id`), populated like the list |
| PATCH | `/orders/:id` | Bearer | Edit form fields (below) → updated order. Only for an unassigned order or one assigned to you, otherwise 403 |
| GET | `/orders/:id/comments` | Bearer | Comment history, oldest first: `[{ _id, text, createdAt, author: { _id, name, surname } }]` |
| POST | `/orders/:id/comments` | Bearer | `{ text }` → 201 `{ comment, order }`. Same ownership rule as PATCH; assigns the order to you and turns a null / New status into In work |
| GET | `/groups` | Bearer | All groups `[{ _id, name }]`, sorted by name |
| POST | `/groups` | Bearer | `{ name }` → new group (201); a name that exists in any letter case → 409 |
| GET | `/admin/statistics` | Admin | Order counts: `{ total, "In work", New, Agree, Disagree, Dubbing }` (no status counts as New) |
| GET | `/admin/managers?page=1` | Admin | Managers (not admins), newest first, 10 per page; each has `statistics` in the same shape for their orders |
| POST | `/admin/managers` | Admin | `{ email, name, surname }` → 201 new manager, not active and without a password until activation; taken email → 409 |
| POST | `/admin/managers/:id/action-token` | Admin | → 201 `{ token }` for the link `<frontend>/activate/<token>` (Activate and Recovery password). Works once, for 30 minutes; a new link replaces the previous one |
| PATCH | `/admin/managers/:id/ban` | Admin | Bans the manager and signs them out everywhere → updated manager |
| PATCH | `/admin/managers/:id/unban` | Admin | Lifts the ban → updated manager |

Every error has the body `{ "status": <code>, "message": "..." }`.

`GET /orders` and `GET /orders/excel` filters (all optional, combined with AND; an empty value such as `?name=` is ignored):

| Param | Match |
|---|---|
| `name`, `surname`, `email`, `phone` | Substring, case-insensitive (`?name=ол` finds Олег, Олена, Володимир) |
| `age` | Exact number |
| `course`, `course_format`, `course_type` | Exact value from the allowed lists |
| `status` | Exact value; `New` also matches orders with no status |
| `group` | Group name, case-insensitive; an unknown group returns no orders |
| `start_date`, `end_date` | `YYYY-MM-DD`, both inclusive, compared in UTC |
| `my` | `true` → only orders assigned to the current user |

In responses, `manager` is `{ _id, name, surname }` and `group` is `{ _id, name }` (or `null`). Sorting by `manager` sorts by surname, by `group` by group name.

`PATCH /orders/:id` body: any of `name`, `surname`, `email`, `phone`, `age`, `course`, `course_format`, `course_type`, `status`, `sum`, `alreadyPaid`, `group` (a group `_id` from `GET /groups`). An empty string or `null` clears the field; unknown fields or an empty body → 400. Once an order has a manager, nobody else can change or comment on it, not even the admin. Setting the status to `New` (or clearing it) frees the order (`manager` becomes `null`); any other status keeps it with the person who edited it.

## Troubleshooting

| Problem | Fix |
|---|---|
| `docker: command not found` or `Cannot connect to the Docker daemon` | Start Docker Desktop and wait for *Engine running* |
| `port is already allocated` (5000, 5173 or 27017) | Another program uses the port. Stop it, or a MongoDB installed on your computer (it uses 27017) |
| API log: `Environment variables validation failure` | `app/.env` is missing or a required variable is empty. Copy it again from `app/.env.example` |
| API log: `MongoServerSelectionError` with Atlas | Your IP is not allowed under **Network Access**, or the user / password in `MONGO_URI` is wrong |
| Import: `ENOENT ... orders.dump` | The file is not at `dumps/orders.dump` |
| Import: refuses because orders exist | Add `--drop` to replace them |
| Sign-in works, then requests return 401 after 10 minutes | The access token expired. The frontend refreshes it itself; in Postman run **Auth / Refresh** |
| Changes in the code don't show up in Docker | Rebuild: `docker compose up --build` |
