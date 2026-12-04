# Video walkthrough — recording script

Companion to `video-walkthrough.mp4` (6 min 37 sec, narrated slideshow).
If re-recording live on Loom, read the lines below while showing the screen
noted for each section. Timings match the finished video.

## 1. Title — 0:00–0:30
**Show:** title slide.
> Hi, I'm Chaithanya Sainath Guttula. This is my walkthrough of the Production
> Order Dashboard I built for SuDu AI's ERP platform. It's a full-stack app: a
> Vue 3 frontend, a Node and Express API, and SQLite. In the next few minutes
> I'll show you the dashboard, creating and updating orders, the priority score,
> the API and tests, and how I would scale it.

## 2. The dashboard — 0:30–1:24
**Show:** dashboard with the 8 seeded orders.
> Here's the dashboard. It lists every production order with its ID, product
> name, quantity, status, due date, and a priority score. The data is seeded
> with eight realistic orders, from an industrial gearbox assembly to a conveyor
> belt roller, across all three statuses: Pending, In Progress, and Completed.
> By default the list is sorted by due date, so the most urgent work is at the
> top. The frontend is Vue 3 with Vite, and all the order data lives in a single
> Pinia store, so the table, the form, and the filters can never drift out of
> sync. The layout is responsive, and I used semantic HTML, ARIA labels, and
> visible focus styles, so the whole dashboard works by keyboard.

## 3. Creating an order — 1:24–2:10
**Show:** the create form, then the real `POST /api/orders` 201 response.
> Creating an order takes one form: product name, quantity, and a due date. The
> form validates as you type. Quantity has to be a positive whole number, the
> date has to be real, and the server validates again, so bad data cannot get in
> even if the frontend is bypassed. Here's a real request. I created a demo servo
> motor order, quantity 320, due December 6th, and the API returned 201 with the
> new order, status Pending, and a priority score of 73 computed on the spot. A
> negative quantity, on the other hand, is rejected with a 400 and a clear error
> message.

## 4. Updating an order's status — 2:10–2:48
**Show:** the demo order before/after, then the real `PATCH` 200 response.
> Updating status is one click. Each row has an Advance Status button that cycles
> Pending to In Progress to Completed. I used one button instead of a dropdown
> because it covers the brief's Pending to In Progress toggle and the Completed
> state in a single control. Here I advanced the demo order I just created: one
> PATCH request to /api/orders/9, and it came back In Progress. The button has an
> ARIA label naming the order and its current status, so screen reader users get
> the full context.

## 5. Search, filter and sort — 2:48–3:25
**Show:** search box, status filter chips, the Pending-only list sorted by priority.
> Finding work is fast. I can search by product name, filter by status, and sort
> by due date or by priority score, ascending or descending. Filtering to Pending,
> for example, leaves just the three orders still waiting to start: the stainless
> steel valve, the precision CNC bracket, and the control panel enclosure. And
> sorting by priority puts the highest score first. All of this is derived in the
> Pinia store with getters, so the components stay thin and the filtering logic
> lives in exactly one place.

## 6. The mock AI priority score — 3:25–4:26
**Show:** the formula, then the three worked examples.
> The priority score is the mock AI feature. It is a transparent heuristic, not a
> black box: forty points for quantity, capped at five hundred units, forty points
> for urgency, decaying linearly over thirty days, and a boost of twenty points if
> an order is overdue, or ten if it is due within three days. Take the conveyor
> belt roller: six hundred units due today scores ninety, the highest on the board.
> The control panel enclosure, only forty-five units and due in three weeks, scores
> sixteen. The score is computed on every read, never stored, so it stays correct
> as dates pass and the formula can change without a database migration. A real
> model would add customer tier, margin, and material availability, but only once
> there's labelled history of which orders were actually expedited.

## 7. API and tests — 4:26–5:24
**Show:** the endpoints table and the real test output.
> The API is three endpoints plus a health check: GET orders, POST orders, and
> PATCH an order's status, with GET by ID and a health endpoint alongside. Errors
> are consistent JSON with proper status codes: 400 for validation, 404 for a
> missing order, 500 for anything unexpected, with no stack traces leaking to
> clients. Testing covers the real HTTP surface. Six backend tests with Jest and
> Supertest run against a fresh temporary database: list, create, validation
> failures, and status updates. All six pass. The frontend has three component
> tests with Vitest and Vue Test Utils, checking the table renders, the empty
> state, and that the status button emits the right order. All three pass.

## 8. Architecture and scaling — 5:24–6:37
**Show:** the architecture diagram, then the scaling steps.
> Architecturally it is a deliberately small two-tier app. The Vue single page
> app talks only to the Express API, and the API owns validation, scoring, and
> the database: a single SQLite table with indexes on due date and status. To
> scale to thousands of orders I would add pagination first, then move SQLite to
> PostgreSQL, run the stateless API behind a load balancer, and add Redis caching
> with invalidation on writes. Beyond that, the order service, a priority service,
> and a notification service would split into microservices behind a gateway,
> communicating with events like Order Status Changed. That matters because this
> dashboard is exactly the kind of routine work SuDu AI wants to automate. It
> replaces manual triage with a validated form, a one-click status update, and
> automatic ranking, so people spend their time on the exceptions, not the list.
> Thanks for watching. The code, README, and design document are in the repository.
