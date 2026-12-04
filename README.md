# Production Order Dashboard — SuDu AI

A Production Order Dashboard for SuDu AI's ERP platform: view, create and update
the status of production orders, with a mock AI priority score that surfaces the
most urgent work first.

**Candidate:** Chaithanya Sainath Guttula — Full Stack Developer pre-interview task
(issued 3 Dec 2026, due Tue 8 Dec 2026)

> **Video walkthrough:** [video-walkthrough.mp4 (6 min 37 sec)](video-walkthrough.mp4) — narrated walkthrough of the dashboard, order creation, status updates, priority score, API/tests and architecture. Narration is synthetic (generated voice-over); the full re-recording script is in [VIDEO_SCRIPT.md](VIDEO_SCRIPT.md).

## Quick start

### Prerequisites

- Node.js 22+ (tested with Node 24) and npm — Node 22+ is required because the
  backend uses Node's built-in `node:sqlite` (see Tech choices below).
- No other services — the database is a local SQLite file, created automatically.

### Run it

```bash
# 1. Install everything (from the repo root)
npm run install:all

# 2. Start the backend (terminal 1) — http://localhost:3001
npm run dev:backend
#    or: cd backend && npm start

# 3. Start the frontend (terminal 2) — http://localhost:5173
npm run dev:frontend
#    or: cd frontend && npm run dev
```

Open http://localhost:5173. The Vite dev server proxies `/api/*` to the backend,
so no CORS configuration is needed in development.

### Environment variables

Backend only (see `backend/.env.example`):

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `3001` | Port the Express API listens on |
| `DATABASE_PATH` | `./data/orders.db` | SQLite file location (relative to `backend/`) |

```bash
cp backend/.env.example backend/.env   # optional; defaults work without it
```

### Tests and build

```bash
npm test            # backend Jest tests + frontend Vitest tests
npm run test:backend
npm run test:frontend
npm run build       # production build of the frontend (frontend/dist/)
```

## Features

- **Order list** — Order ID, Product Name, Quantity, Status
  (Pending / In Progress / Completed), Due Date and Priority Score, sorted by due
  date by default.
- **Create order** — Product Name, Quantity, Due Date, with client-side validation
  and inline error messages; server-side validation as well.
- **Update status** — "Advance status" cycles Pending → In Progress → Completed
  (this covers the brief's Pending ↔ In Progress toggle and the Completed state).
- **Search / filter / sort** — search by product name, filter by status, sort by
  due date or priority score, ascending or descending.
- **Mock AI priority score (0–100)** — computed by the backend on every read and
  create, so the frontend and API always agree.
- **Accessibility** — semantic HTML (`<table>`, `<label>`, headings), ARIA labels
  on the status buttons, `role="alert"`/`role="status"` on messages, visible
  `:focus-visible` styles, and full keyboard operability (all controls are native
  buttons/inputs/selects).
- **Responsive** — single-column layout on small screens, form + table side by
  side from 900 px; the table scrolls horizontally on narrow screens.

## Mock AI priority score — formula

Computed deterministically in `backend/src/priority.js` (also documented in
`DESIGN.md`):

```
score = quantityScore + urgencyScore + overdueBoost        (0–100, rounded)
  quantityScore = 40 * min(quantity, 500) / 500            (0–40)
  urgencyScore  = 40            if overdue
                = 40 * max(0, (30 - daysUntilDue) / 30)   otherwise  (0–40)
  overdueBoost  = 20 if overdue, 10 if due within 3 days, else 0   (0–20)
```

Higher quantity + closer due date = higher priority; overdue orders get the
maximum urgency score plus a 20-point boost. Examples: qty 500 + overdue = 100;
qty 250 due in 2 days ≈ 67; qty 10 due in 60 days ≈ 1. The score is computed, not
stored, so the formula can change without a migration.

## Tech choices

| Layer | Choice | Why |
| --- | --- | --- |
| Frontend | Vue 3 + Vite | Brief requirement; Vue's single-file components keep the dashboard small and readable, Vite gives instant dev feedback and a fast production build. |
| State | Pinia | Brief requirement; a single store owns orders, filters and sort, so the form, table and filters never drift out of sync. |
| Backend | Node.js + Express | Brief requirement; minimal, well-understood, easy to test with Supertest. |
| Database | SQLite (Node built-in `node:sqlite`) | Brief requirement; zero setup, a single file, synchronous API that keeps the code simple. Indexes on `due_date` and `status` cover the two hot queries. `better-sqlite3` was tried first and does not build in this environment (node-gyp `EPERM fchown`); `node:sqlite` is the same SQLite engine with no native build. A real deployment would move to PostgreSQL (see DESIGN.md). |
| Tests | Jest + Supertest (backend), Vitest + Vue Test Utils (frontend) | Jest/Supertest test the real HTTP surface; Vitest matches the Vite toolchain for component tests. |

## Architecture overview

```
┌─────────────────────────┐      HTTP / JSON       ┌─────────────────────────┐
│  Frontend (Vue 3 +      │  ───────────────────▶  │  Backend (Node +       │
│  Vite + Pinia)          │  GET/POST/PATCH        │  Express)               │
│  :5173 in dev           │  /api/orders           │  :3001                  │
│                         │  ◀───────────────────  │  ┌──────────────────┐   │
│  App.vue                │   orders +             │  │ priority.js      │   │
│  ├─ OrderForm.vue       │   priorityScore        │  │ (score formula)  │   │
│  ├─ OrderTable.vue      │                        │  └──────────────────┘   │
│  └─ stores/orders.js    │                        │  ┌──────────────────┐   │
│     (Pinia)             │                        │  │ db.js (SQLite)   │   │
└─────────────────────────┘                        │  │ orders.db + seed │   │
                                                   │  └──────────────────┘   │
                                                   └─────────────────────────┘
```

The frontend never talks to the database; all data flows through the REST API.
The backend is stateless apart from the SQLite file, so it can be scaled
horizontally once the database moves to a shared store. Full detail, API
request/response examples and the database schema are in `DESIGN.md`.

## API (summary)

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/orders` | List all orders, sorted by due date, each with `priorityScore` |
| `GET` | `/api/orders/:id` | One order (404 if missing) |
| `POST` | `/api/orders` | Create an order (201; 400 on invalid input) |
| `PATCH` | `/api/orders/:id` | Update status only (400 on invalid status, 404 if missing) |
| `GET` | `/api/health` | Health check |

Validation on create: `productName` required non-empty string, `quantity`
positive integer, `dueDate` valid `YYYY-MM-DD` date. On status update, `status`
must be one of `Pending`, `In Progress`, `Completed`.

## Seed data

On first run the backend creates `backend/data/orders.db` and seeds 8 realistic
orders across all three statuses, with varied products, quantities and due dates
(some overdue, some due soon, some weeks out). Due dates are relative to the
first-run date so the demo always shows a spread of priorities. Delete the
`.db` file to re-seed.

## Scalability approach and improvements

- **Pagination** — `GET /api/orders` currently returns all rows (fine for 8 seed
  orders, not for 10,000). Add `?page&limit` with `LIMIT/OFFSET` (or keyset
  pagination on `due_date, id`) before the list grows.
- **Caching** — the priority score is cheap to compute, but a read-heavy list
  could be cached (in-memory / Redis) with invalidation on POST/PATCH; `ETag` /
  `Cache-Control` on list responses is a cheaper first step.
- **Indexing** — indexes already exist on `due_date` and `status`; add a
  composite index if filtering by status + due date becomes common.
- **Load balancing** — the API is stateless; run multiple instances behind a
  load balancer once SQLite is replaced by PostgreSQL (SQLite's single-writer
  model is the bottleneck).
- **Microservices** — split the order service from a future priority/AI service
  and a notification service; see DESIGN.md for the proposed split.
- **Frontend** — code-split routes when the dashboard grows beyond one page;
  virtualise the table for very long lists.

## Assumptions made

1. **Status flow:** the brief asks for a Pending ↔ In Progress toggle and a
   Completed state. "Advance status" cycles Pending → In Progress → Completed
   (and back to Pending from Completed), which covers both in one control and
   keeps the UI to a single button per row.
2. **New orders start as Pending** — the brief does not specify an initial
   status; Pending is the natural default.
3. **Priority is a heuristic, not a model** — labelled "mock AI" throughout; the
   formula is transparent and documented rather than presented as learned.
4. **Single user, no auth** — the brief does not ask for authentication or
   multi-user support, so none is implemented; auth would be the first addition
   for a real deployment.
5. **Due-date semantics** — dates are calendar dates (`YYYY-MM-DD`, UTC); "days
   until due" counts whole days from today.
6. **Seed dates are relative** to first run (see above) so the demo stays
   meaningful over time.

## How this aligns with SuDu AI's goal of automating 80% of routine tasks

SuDu AI aims to automate 80% of routine work, and this dashboard is a small,
concrete instance of that goal: today, deciding which production order to work
on next is a routine, manual triage task — someone scans a spreadsheet, checks
quantities and due dates, and chases status updates by hand. This feature
automates exactly that loop: orders are captured once through a validated form
instead of re-typed, their status is updated with a single click instead of a
round of messages, and the priority score does the triage automatically,
surfacing overdue and large orders without anyone having to sort or filter by
hand. The remaining 20% — the judgement calls, such as expediting a small order
for a strategic customer or holding a large one for missing material — stays
with people, informed by the score rather than replaced by it. Built this way,
the dashboard does not just digitise a list; it removes the repetitive
decisions around the list, which is the pattern SuDu AI's automation goal
depends on: automate the routine ranking, updating and surfacing, and leave
humans the exceptions.

## Project structure

```
.
├── README.md
├── DESIGN.md
├── package.json            # root scripts (run/test both parts)
├── .gitignore
├── backend/
│   ├── package.json
│   ├── .env.example
│   ├── src/
│   │   ├── server.js       # entry point — listens on PORT
│   │   ├── app.js          # Express app (routes, validation, errors)
│   │   ├── db.js           # SQLite init + seed data
│   │   └── priority.js     # mock AI priority-score formula
│   ├── tests/
│   │   └── orders.test.js  # Jest + Supertest API tests
│   └── data/
│       └── orders.db       # created on first run (gitignored)
└── frontend/
    ├── package.json
    ├── vite.config.js      # dev proxy /api -> :3001; Vitest jsdom env
    ├── index.html
    └── src/
        ├── main.js
        ├── App.vue
        ├── assets/main.css
        ├── stores/orders.js        # Pinia store
        ├── components/
        │   ├── OrderForm.vue
        │   └── OrderTable.vue
        └── __tests__/OrderTable.test.js
```
