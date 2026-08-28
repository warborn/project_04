# Intenso Café — Agent guide

Intenso Café is a sales panel for a neighborhood coffee shop. The shipped screen is the admin **bitácora de órdenes**, not a POS and not the customer website.

**Start here:** [`ARCHITECTURE.md`](ARCHITECTURE.md) for the full system overview, file map, and documentation navigation.

This repo is also a teaching project: write in plain language and link to docs instead of assuming CS background.

## Stack (read once)

| Area | Fact |
| --- | --- |
| Platform | Vite + React frontend, Express API, PostgreSQL 17 |
| Languages | TypeScript |
| Runtime / package manager | Node, npm. Two packages: `frontend/` and `backend/` |
| Build / run | Backend `npm run dev` (:3001). Frontend `npm run dev` (:5173, proxies `/api`) |
| Data | `pg` + SQL. No ORM. Schema: [`db/schema.sql`](db/schema.sql) |
| UI / forms / nav | One route `/` → `SalesLogPage`. Tailwind. Spanish UI strings in the page |
| i18n | No i18n library. Single locale (es) |
| Secrets | `backend/.env` gitignored; copy `backend/.env.example` |
| Auth | Stub user Karla unless `X-Staff-User-Id` |
| Tests | **No automated test runner** |

## Hard constraints

Violations are bugs.

1. **User stories and the WhatsApp/vitrine site are hypotheses**, not shipped work, until the owner is interviewed. → [vision](.context/vision/project-vision.md)
2. **Store business events; calculate reports.** Do not add summary tables that duplicate `orders`. → [ADR-0001](.context/decisions/0001-relational-sales-model.md)
3. **Money is `NUMERIC`, never float.** Line items snapshot `unit_price` and product names. → [constraints](.context/constraints.md)
4. **Do not hard-delete payments or sold variants.** Cancel with `status`; retire products with `is_active`. → [ADR-0001](.context/decisions/0001-relational-sales-model.md)
5. **Ingresos ≠ ganancia.** Completed sales minus nothing else. Hide fake gross margin. → [vision](.context/vision/project-vision.md)
6. **Never commit secrets** (`.env*`, keystores, tokens). Only `*.example` files are tracked.
7. **Never bump versions or cut a release proactively.** The developer asks explicitly.
8. **Don't silently update docs.** After substantial work, emit a `## Context-Update Assessment` and prompt once. → [`.cursor/rules/context-maintenance.mdc`](.cursor/rules/context-maintenance.mdc)
9. **Non-trivial features (POS, inventory, auth, multi-location) go through OpenSpec** (`/opsx:propose`) before code. → [openspec-workflow](.context/agents/openspec-workflow.md)

## More guidance

→ [`.context/agents/README.md`](.context/agents/README.md) — topic index (build/run, data layer, testing, conventions).

Always-on rules (mirrored for Claude Code in [`CLAUDE.md`](CLAUDE.md)):

<!-- aiscaffold:rules-list:start -->
- [`intenso-cafe-architecture.mdc`](.cursor/rules/intenso-cafe-architecture.mdc) — Always-on architecture context
- [`context-maintenance.mdc`](.cursor/rules/context-maintenance.mdc) — Context maintenance / doc orchestration
- [`core-workflow.mdc`](.cursor/rules/core-workflow.mdc) — Core workflow
- [`git-workflow.mdc`](.cursor/rules/git-workflow.mdc) — Git workflow
- [`verify-then-converge.mdc`](.cursor/rules/verify-then-converge.mdc) — Verify-then-converge (AI-review loop)
<!-- aiscaffold:rules-list:end -->
