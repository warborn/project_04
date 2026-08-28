# Agent topic index

The map of "where do I look for X" for agents working in Intenso Café. Keep entries
short and link out — this is an index, not a manual.

## Build / run / verify

See [core-workflow.mdc](../../.cursor/rules/core-workflow.mdc): `backend` `npm run db:reset` then `npm run dev`; `frontend` `npm run dev`. No test runner. Typecheck with `tsc`.

## Project layout

Canonical tree: [ARCHITECTURE.md](../../ARCHITECTURE.md). Load-bearing: `frontend/src/pages/SalesLogPage.tsx`, `backend/src/routes/`, `db/schema.sql`.

## Data layer

Postgres via `pg`. Routes issue SQL; Zod validates query params. `NUMERIC` comes back as strings — parse in the API. No second HTTP client. Inventory tables are unused.

## Conventions & gotchas

[AGENTS.md](../../AGENTS.md) hard constraints. [constraints.md](../constraints.md) for JSON baskets / FLOAT / deleting payments. [ADR-0001](../decisions/0001-relational-sales-model.md) for the sales shape. Teaching tone: prefer links over jargon.

## Testing

**No automated tests.** Verify with tsc + curling `/api/orders` and `/api/sales/summary` + clicking the bitácora. Postgres CHECKs/FKs are the integrity gate for writes (when POS exists).

## Spec-driven development (OpenSpec)

Non-trivial changes are proposed as specs first. Author with `/opsx:propose`, implement with `/opsx:apply`, archive with `/opsx:archive`. Full playbook: [`openspec-workflow.md`](openspec-workflow.md).
