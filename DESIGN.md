# Design — Production Order Dashboard (SuDu AI)

## 1. Architecture overview

A deliberately small two-tier app, so the whole feature can be read in one sitting:

```
Browser
  └─ Vue 3 SPA (Vite, Pinia)
       │  HTTP/JSON, relative /api/* (proxied to :3001 in dev)
       ▼
Express API (Node.js)
  ├─ routes + validation (app.js)
  ├─ priority scoring (priority.js) — pure function, no I/O
  └─ SQLite via Node built-in node:sqlite (db.js)
       └─ backend/data/orders.db  (single file, WAL mode)
```

Design principles:

- **Thin frontend, honest backend.** All validation and scoring live on the
  server; the frontend repeats validation only for fast user feedback. The API
  is the source of truth, so a second client (mobile, CLI) would get the same
  behaviour.
- **No framework magic where a function will do.** The priority score is a
  pure function of `(quantity, dueDate)` — trivially testable, no service
  object, no hidden state.
- **Testable by construction.** `createApp({ dbPath })` accepts an injected
  database path, so tests run against a fresh temp database per test with no
  mocks of the database layer and no shared state.

## 2. Database schema

SQLite, one table (the brief's scope is a single entity; no joins are needed):

```sql
CREATE TABLE orders (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  product_name TEXT NOT NULL,
  quantity     INTEGER NOT NULL CHECK (quantity > 0),
  status       TEXT NOT NULL DEFAULT 'Pending'
               CHECK (status IN ('Pending', 'In Progress', 'Completed')),
  due_date     TEXT NOT NULL,              -- YYYY-MM-DD, UTC calendar date
  created_at   TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at   TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX idx_orders_due_date ON orders (due_date);
CREATE INDEX idx_orders_status   ON orders (status);
```

Notes:

- `due_date` is stored as text in ISO format so it sorts lexicographically and
  needs no timezone conversion; the API treats it as a calendar date.
- The `CHECK` constraints are a second line of defence behind API validation —
  a bad row cannot be written even if validation is bypassed.
- `priorityScore` is **not** stored: it is computed on read (see §4), so a
  formula change needs no migration and scores never go stale as dates pass.
- The table is created on first run and seeded with 8 orders only when empty,
  so restarting the server never wipes user-created orders.

### Seed data

8 orders, all three statuses, varied quantities (45–600) and due dates
(10 days overdue → 21 days out, relative to first run): Industrial Gearbox
Assembly, Precision CNC Bracket, Hydraulic Pump Unit, Stainless Steel Valve,
Electric Motor Housing, Control Panel Enclosure, Conveyor Belt Roller,
Aluminium Heat Sink.

## 3. API design

Base URL: `http://localhost:3001`. All responses are JSON. Errors use
`{ "error": "<message>", "details": ["..."] }` (details only for validation).

### GET /api/orders

List all orders, sorted by `due_date` ascending (then `id`).

```json
// 200 OK
[
  {
    "id": 1,
    "productName": "Industrial Gearbox Assembly",
    "quantity": 120,
    "status": "In Progress",
    "dueDate": "2026-12-02",
    "priorityScore": 78,
    "createdAt": "2026-12-04 10:00:00",
    "updatedAt": "2026-12-04 10:00:00"
  }
]
```

### GET /api/orders/:id

One order. `404 { "error": "Order not found" }` if the id does not exist.

### POST /api/orders

```json
// Request
{ "productName": "Stainless Steel Valve", "quantity": 500, "dueDate": "2026-12-06" }

// 201 Created — new orders start as Pending; priorityScore is computed
{ "id": 9, "productName": "Stainless Steel Valve", "quantity": 500,
  "status": "Pending", "dueDate": "2026-12-06", "priorityScore": 92,
  "createdAt": "2026-12-04 10:05:00", "updatedAt": "2026-12-04 10:05:00" }
```

Validation (400 `{ "error": "Validation failed", "details": [...] }`):

- `productName`: required, non-empty string (trimmed).
- `quantity`: required, positive integer (`Number.isInteger` — `2.5` and `"10"`
  are rejected, not coerced).
- `dueDate`: required, valid calendar date in `YYYY-MM-DD` (regex + real-date
  check, so `2026-02-30` is rejected).

### PATCH /api/orders/:id

Status only — no other field can be changed through this endpoint.

```json
// Request
{ "status": "In Progress" }

// 200 OK — the updated order
{ "id": 1, "productName": "Industrial Gearbox Assembly", "quantity": 120,
  "status": "In Progress", "dueDate": "2026-12-02", "priorityScore": 78,
  "createdAt": "2026-12-04 10:00:00", "updatedAt": "2026-12-04 10:05:00" }
```

- `400` if `status` is not one of `Pending`, `In Progress`, `Completed`.
- `404 { "error": "Order not found" }` if the id does not exist.
- Malformed JSON bodies return `400 { "error": "Invalid JSON body" }`;
  unexpected errors return `500 { "error": "Internal server error" }` and are
  logged server-side (no stack traces leak to clients).

### GET /api/health

`200 { "status": "ok" }` — for uptime checks and load-balancer health probes.

## 4. Mock AI priority score

Pure function `computePriorityScore({ quantity, dueDate })` in
`backend/src/priority.js`, documented in full in the README. Summary:

```
score = 40 * min(quantity, 500)/500
      + (overdue ? 40 : 40 * max(0, (30 - daysUntilDue)/30))
      + (overdue ? 20 : daysUntilDue <= 3 ? 10 : 0)
```

clamped to 0–100 and rounded. Design choices:

- **Two signals only** (quantity, due date) — exactly what the brief asks for.
- **Capped quantity** (500) so one huge order cannot saturate the scale.
- **Linear urgency decay over 30 days** — simple to explain to a user; an
  exponential decay would be more "realistic" but harder to reason about.
- **Explicit overdue boost** — overdue work must be visible even if it is small.
- **Computed, not stored** — scores stay correct as time passes, and the
  formula can be tuned without a migration.

A real model would add customer tier, margin, material availability and machine
capacity, and would need labelled historical data (which orders were actually
expedited and why) before it could beat this heuristic honestly.

## 5. Frontend design

- **Pinia store** (`stores/orders.js`): owns `orders`, `loading`, `error`,
  filters (`search`, `statusFilter`) and sort (`sortBy`, `sortDir`); getters
  derive `filteredOrders` and per-status counts. Components read the store;
  they never fetch directly.
- **Components:** `App.vue` (layout, filters, counts), `OrderForm.vue`
  (create + client-side validation), `OrderTable.vue` (table, status button).
- **Status update:** one "Advance status" button per row cycles
  Pending → In Progress → Completed → Pending. It is a native `<button>` with
  an `aria-label` naming the order and its current status, so screen-reader
  users get the full context.
- **Accessibility:** semantic table/headings/labels, `role="alert"` on form and
  API errors, `role="status"` on loading/success/counts, `:focus-visible`
  outlines, keyboard-operable controls throughout, colour is never the only
  signal (status also has text; overdue also has the word "overdue").

## 6. Scalability and microservices extension

Current limits, stated plainly: one Express process, one SQLite file
(single-writer), unbounded list response, no auth, no cache.

Scaling path, in order of need:

1. **Pagination** on `GET /api/orders` (`?page&limit`, keyset on
   `(due_date, id)`); the existing `due_date` index already supports it.
2. **PostgreSQL** replaces SQLite; the SQL is standard enough that the move is
   mostly a driver change, plus a connection pool.
3. **Stateless API behind a load balancer** — the app holds no in-process state
   besides the DB handle, so horizontal scaling is straightforward after step 2.
4. **Caching** — Redis for the order list with invalidation on POST/PATCH, or
   `ETag`/`Cache-Control` first if traffic is modest.
5. **Microservices split** (when the ERP grows beyond orders):
   - **Order Service** — CRUD + status workflow (this app's backend).
   - **Priority / AI Service** — owns the scoring model, exposes
     `POST /score` (batch) so the model can be retrained and deployed
     independently; the order service calls it or consumes precomputed scores.
   - **Notification Service** — watches status changes / overdue orders and
     notifies planners (email/Slack), driven by events, not polling.
   - **API Gateway + auth** in front, with per-service databases and events
     (e.g. `OrderStatusChanged`) as the integration contract rather than
     shared tables.

## 7. Testing strategy

- **Backend (Jest + Supertest, `backend/tests/orders.test.js`):** tests run
  against the real Express app and a fresh temp SQLite database per test —
  no mocks. Coverage: list returns 8 seeded orders sorted by due date with
  scores in range; create succeeds (201, status Pending, score present);
  create rejects negative quantity / blank name / bad date (400); PATCH
  updates status (200); PATCH returns 404 for a missing id and 400 for an
  invalid status.
- **Frontend (Vitest + Vue Test Utils, `frontend/src/__tests__/OrderTable.test.js`):**
  renders the table with sample orders and asserts rows, headers, priority
  values, the empty state, and that clicking "Advance status" emits the order.
- **Manual verification:** start the backend, `curl` GET / POST (valid and
  invalid) / PATCH, and use the UI in a browser (create, search, filter,
  sort, advance status). Recorded in the delivery report.
- **Not covered (deliberate):** end-to-end browser tests (Playwright/Cypress)
  and load tests — out of scope for this task; they are the next testing step.

## 8. Trade-offs and assumptions

| Decision | Trade-off |
| --- | --- |
| SQLite / node:sqlite | Zero setup and a single file, but single-writer and not horizontally scalable — acceptable for the task, PostgreSQL for production. |
| Score computed on read | Always fresh, no migration on formula change; costs a little CPU per row — negligible at this scale, cacheable later. |
| Status cycle in one button | One control covers the brief's toggle + Completed state, but a user cannot jump Pending → Completed directly; a status dropdown would fix that if requested. |
| No auth | Keeps the task in scope; auth (and per-user scoping) is the first production addition. |
| Relative seed dates | The demo always shows overdue / due-soon / future orders, but seed dates are not fixed calendar dates — fine for a demo, not for a fixture-based test (tests use a fresh DB, not the seeds' dates). |
| No pagination yet | Simpler code for 8–100 rows; must be added before real data volumes (see §6). |
