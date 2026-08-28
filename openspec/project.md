# Project Context

> Read by OpenSpec when generating change artifacts. Keep it short and link to the
> canonical docs instead of duplicating them. Source of truth for architecture is
> [`ARCHITECTURE.md`](../ARCHITECTURE.md); for invariants, [`AGENTS.md`](../AGENTS.md)
> and [`.cursor/rules/intenso-cafe-architecture.mdc`](../.cursor/rules/intenso-cafe-architecture.mdc).

OpenSpec v2 also reads [`openspec/config.yaml`](config.yaml) `context:`. Keep that block in sync with this file.

## Purpose

Intenso Café is a sales panel for a neighborhood coffee shop. The correctness-critical flow today is the **bitácora**: list tickets and report **ingresos** from completed orders only. The owner is not interviewed; do not spec WhatsApp vitrine or inventory as if they were live.

Non-trivial work (POS capture, auth, inventory, refunds, multi-location) **must** go through `/opsx:propose` before implementation.

## Tech Stack

- **Platform / language**: Vite + React + Express + PostgreSQL 17 · TypeScript.
- **Data**: `pg` + SQL in `backend/src/routes/`; schema `db/schema.sql`. No ORM.
- **State / UI / nav**: one screen `SalesLogPage`; Tailwind; Spanish hardcoded.
- **Secrets / config**: `backend/.env` untracked; `backend/.env.example` committed. Stub auth Karla.

## Project Conventions

- Sales shape: orders / order_items / payments / snapshots — [ADR-0001](../.context/decisions/0001-relational-sales-model.md).
- Ingresos ≠ ganancia. Cancelled rows do not add to revenue.
- Teaching repo: write specs a non-CS teammate can follow.
- **Commits**: only when asked; subject states the why. Never bump versions or cut a release proactively.

## Constraints & Domain Notes

- Full forbidden-pattern list: [`.context/constraints.md`](../.context/constraints.md). Durable decisions: [`.context/decisions/`](../.context/decisions/).
- User stories (top products, profit, recipes, “quién elaboró”) are hypotheses until the owner confirms.
- Inventory tables exist unused; do not fake COGS in the UI.

## Key Commands

```bash
cd backend && npm run db:reset && npm run dev
cd frontend && npm run dev
# verify: GET /api/me, /api/orders, /api/sales/summary ; open http://localhost:5173
# types: cd frontend && npx tsc -b ; cd backend && npx tsc --noEmit
```

## OpenSpec Workflow

Spec-driven development runs on the OpenSpec CLI (`core` profile, `spec-driven`
schema). Author changes with `/opsx:propose`, implement with `/opsx:apply`, and
finish with `/opsx:archive`. Full playbook (when to use it, conventions, how it
relates to `.context/`): [`.context/agents/openspec-workflow.md`](../.context/agents/openspec-workflow.md).
