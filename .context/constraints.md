# Constraints — forbidden patterns & hard-won incidents

Append-only memory of patterns that broke production, lint, or the build — so future
agents (and humans) don't repeat them. Add an entry under the relevant `### <area>`
heading whenever a session hits one. Don't delete entries unless an ADR explicitly
supersedes them. When this file passes ~250 lines or ~10 entries, split it per the
progressive-disclosure rule in `context-maintenance.mdc`.

Each entry should read:

```markdown
### <area>

**Forbidden: <short name>**
- **What:** the pattern that bit us.
- **Why:** the failure it caused (with the symptom/error if memorable).
- **Instead:** the correct approach.
- **Seen:** <date> — <one-line context / PR>.
```

---

### Secrets & config

**Forbidden: hardcoded secrets / tokens / machine paths**
- **What:** committing an API key, token, or absolute local path in source.
- **Why:** leaks credentials; breaks on other machines/CI.
- **Instead:** read from env/config; commit only `*.example` templates.
- **Seen:** baseline rule.

### Documentation

**Forbidden: silently editing project docs**
- **What:** changing `ARCHITECTURE.md` / `AGENTS.md` / `.context/**` without being asked.
- **Why:** doc churn the maintainer didn't approve; drifts the triple-hub.
- **Instead:** emit the `## Context-Update Assessment`, prompt once, then apply. See `context-maintenance.mdc`.
- **Seen:** baseline rule.

### Sales model

**Forbidden: JSON / CSV / product_1 columns for the basket**
- **What:** storing the sold lines as JSON, a comma-separated string, or `product_1`…`product_n`.
- **Why:** you cannot ask “how many lattes?” without parsing text; constraints and indexes do not apply.
- **Instead:** one `order_items` row per variant sold. See [ADR-0001](decisions/0001-relational-sales-model.md).
- **Seen:** 2026-07 — modeling 101 with the team ([legacy](legacy/database-modeling-101.md)).

**Forbidden: FLOAT / REAL for money**
- **What:** `float`/`double` columns or JS number arithmetic as the source of truth for pesos.
- **Why:** binary floats cannot represent 0.10 exactly; reports silently lose cents.
- **Instead:** Postgres `NUMERIC(12,2)` (and `NUMERIC(12,3)`/`(12,4)` for qty/cost). API parses NUMERIC strings to numbers for JSON.
- **Seen:** 2026-08-10 — schema design ([legacy](legacy/schema-decisions.md)).

**Forbidden: deleting financial history**
- **What:** `DELETE FROM payments` or deleting a variant that has been sold; “fixing” a sale by editing yesterday’s `unit_price` from today’s menu.
- **Why:** daily ingresos stop matching the tickets; receipts lie after a rename/price change.
- **Instead:** `status = 'cancelled'`; `is_active = false`; snapshots on `order_items`. Payments use `ON DELETE RESTRICT`.
- **Seen:** 2026-08-10 — FK tests on `coffeeshop_dev`.
