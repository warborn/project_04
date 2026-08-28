# Intenso Café — Architecture

> **Canonical map of the system.** This is the entry point for humans and agents.
> [`AGENTS.md`](AGENTS.md) (hard constraints) and
> [`.cursor/rules/intenso-cafe-architecture.mdc`](.cursor/rules/intenso-cafe-architecture.mdc)
> (always-on reminders) must agree with this file.

## What Intenso Café is

Intenso Café is a sales panel for a neighborhood coffee shop that today records tickets in a paper notebook. The owner has **not** been interviewed; admin user stories from the team are hypotheses.

What exists in this repo is **phase 1 of the admin panel**: a full-screen **bitácora de órdenes** (prototype Tablet 4A). Staff can filter a date range, expand a ticket, and see ingresos, ticket promedio, and top products. It is a review screen, not a POS for capturing new sales.

A second, unimplemented vision is a customer-facing vitrine (menu, hours, local cart, WhatsApp checkout, Google Places). Do not treat that as shipped.

Correctness-critical flow today: listing completed orders and summing **ingresos** (completed sales only). Cancelled tickets must not inflate revenue. Do not label that number as ganancia / profit.

## Stack

- **Platform**: Web app — Vite + React (frontend) talking to Express (backend) over HTTP, Postgres 17
- **Languages**: TypeScript
- **Version**: 0.1.0

| Area | Choice | Where |
|---|---|---|
| UI | React 19, React Router, Tailwind v4, full-screen tablet layout | `frontend/` |
| API | Express 5, Zod query validation, SQL via `pg` (no ORM) | `backend/` |
| Database | PostgreSQL 17, schema in `db/schema.sql`, local db `coffeeshop_dev` | `db/` |
| Auth | Stub: Karla (`karla@intensocafe.mx`) unless `X-Staff-User-Id` is set | `backend/src/middleware/stubUser.ts` |
| State | React `useState` / `useEffect`; no Redux / React Query | `frontend/src/pages/SalesLogPage.tsx` |
| i18n | Spanish copy hardcoded in the UI. Single locale. | Sales log page |
| Secrets | `backend/.env` (gitignored); template `backend/.env.example` | |
| Timezone | `America/Mexico_City` for business-day grouping | `backend/src/db.ts`, views in schema |

## System overview

```text
Browser (SalesLogPage)
    │  GET /api/me | /api/orders | /api/sales/summary
    ▼
Vite dev server  :5173  ──proxy /api──►  Express  :3001
                                              │
                                              ▼
                                       PostgreSQL
                                       coffeeshop_dev
```

Reports are queries over stored events (`orders`, `order_items`, `payments`). There is no `daily_sales` table. Inventory tables exist in the schema but are unused in the app.

```mermaid
flowchart LR
  UI[Bitacora 4A] --> API[Express]
  API --> PG[(coffeeshop_dev)]
```

## Module / file map

```text
frontend/
  src/pages/SalesLogPage.tsx   Bitácora 4A (only screen)
  src/api/client.ts            fetch wrappers for /api
  src/lib/format.ts            dates/money in America/Mexico_City
  vite.config.ts               proxy /api → :3001
backend/
  src/index.ts                 Express app
  src/db.ts                    pg Pool + SHOP_TIMEZONE
  src/middleware/stubUser.ts   stub staff user
  src/routes/orders.ts         GET /api/orders
  src/routes/sales.ts          GET /api/sales/summary
  src/seed.ts                  staff, menu, ~30 days of orders
db/
  schema.sql                   source of truth for tables/views
  seed.sql                     pointer to backend seed
.context/                      engineering memory (this framework)
.context/legacy/               modeling docs from the teaching sessions
```

## Key patterns

- **Store facts, calculate reports** — [ADR-0001](.context/decisions/0001-relational-sales-model.md); views `v_daily_sales`, `v_product_sales`.
- **Order header + line items + payments** — never JSON baskets or `payment_method` on `orders`. Same ADR.
- **Price/name snapshots on `order_items`** — historical receipts must survive menu edits. Same ADR.
- **Stub auth** — no sessions; default staff is Karla. Login is out of v1.
- **Full-screen bitácora** — Claude Design canvas chrome is not part of the app.
- **OpenSpec for non-trivial work** — POS, inventory, auth, and similar changes go through `/opsx:propose` first. [`.context/agents/openspec-workflow.md`](.context/agents/openspec-workflow.md).

## Documentation navigation

This table is the **hub** of the triple-hub topology. It is kept in sync by
`ai-workflow-scaffold` — do not hand-edit between the markers; run
`ai-workflow-scaffold validate` after changing the installed rule set.

<!-- aiscaffold:rules-table:start -->
| Guidance | Rule | Always-on |
|---|---|---|
| Always-on architecture context | [`intenso-cafe-architecture.mdc`](.cursor/rules/intenso-cafe-architecture.mdc) | yes |
| Context maintenance / doc orchestration | [`context-maintenance.mdc`](.cursor/rules/context-maintenance.mdc) | yes |
| Core workflow | [`core-workflow.mdc`](.cursor/rules/core-workflow.mdc) | yes |
| Git workflow | [`git-workflow.mdc`](.cursor/rules/git-workflow.mdc) | yes |
| Verify-then-converge (AI-review loop) | [`verify-then-converge.mdc`](.cursor/rules/verify-then-converge.mdc) | yes |
| Code review (repo overlay) | [`code-review.mdc`](.cursor/rules/code-review.mdc) | on-request |
<!-- aiscaffold:rules-table:end -->

### Engineering memory (`.context/`)

| Topic | Path |
|---|---|
| Project vision | [`.context/vision/project-vision.md`](.context/vision/project-vision.md) |
| Constraints (forbidden patterns) | [`.context/constraints.md`](.context/constraints.md) |
| Decisions / ADRs | [`.context/decisions/`](.context/decisions/) |
| Patterns (deep dives) | [`.context/patterns/`](.context/patterns/) |
| History | [`.context/history.md`](.context/history.md) |
| Agent topic index | [`.context/agents/README.md`](.context/agents/README.md) |
| Pre-framework modeling notes | [`.context/legacy/`](.context/legacy/) |

## When working on...

- **Bitácora / sales reports** — `frontend/src/pages/SalesLogPage.tsx`, `backend/src/routes/orders.ts`, `backend/src/routes/sales.ts`. Ingresos = `status = 'completed'` only.
- **Schema / new tables** — `db/schema.sql`, [ADR-0001](.context/decisions/0001-relational-sales-model.md), [`.context/legacy/schema-decisions.md`](.context/legacy/schema-decisions.md).
- **Capturing new sales (POS)** — not built. OpenSpec first. Schema already has `orders` / `order_items` / `payments`.
- **Inventory, recipes, COGS, “ganancias”** — tables exist unused. Phase 3–4. Do not fake margin numbers.
- **Login / roles** — stub only. `staff_users.password_hash` is nullable on purpose.
- **Customer site / WhatsApp / Google Places** — vision only; not in this codebase.
