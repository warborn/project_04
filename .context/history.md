# History — architectural changelog

Most-recent-first log of architecturally significant changes: new patterns, major
migrations, schema-affecting changes, deprecation of a shared hook/component, or
replacement of a widely-used utility. Not a commit log — only changes a future agent
benefits from knowing about. Split per the progressive-disclosure rule when it grows.

Format:

```markdown
## YYYY-MM-DD — <one-line summary>

**Scope:** <feature / module / shared>
**What changed:**
**Why:**
**Related decisions:** <ADR slug or 'none'>
```

---

## 2026-08-28 — AI-first documentation framework adopted

**Scope:** repo-wide (docs/tooling)
**What changed:** Scaffolded the AI-first documentation + workflow framework with
`ai-workflow-scaffold` — `ARCHITECTURE.md`/`AGENTS.md`/`CLAUDE.md` hub, always-on rules,
`.context/` engineering memory, OpenSpec, and Cursor/Claude/Codex glue. Modeling notes
copied to `.context/legacy/`.
**Why:** one conversation held weeks of team context; agents need it in the repo.
**Related decisions:** [ADR-0001](decisions/0001-relational-sales-model.md)

## 2026-08-26 — Bitácora 4A (full screen)

**Scope:** `frontend/`, `backend/`
**What changed:** Monorepo Vite+Express; `GET /api/me|orders|sales/summary`; seed of ~30 days;
tablet bitácora then stripped of Claude Design canvas chrome so the panel is full-screen.
**Why:** first screen is review of sales, not capture. Prototype 4A (expandable rows) was the chosen direction.
**Related decisions:** none (UI); sales shape is ADR-0001

## 2026-08-10 — Postgres schema on `coffeeshop_dev`

**Scope:** `db/schema.sql`
**What changed:** 11 tables + 4 views; FKs and checks tested (unique folio, qty > 0, payments RESTRICT).
**Why:** replace the notebook without blocking later inventory/profit stories.
**Related decisions:** [ADR-0001](decisions/0001-relational-sales-model.md)

## 2026-07-27 — Modeling 101 with the team

**Scope:** conceptual (see `.context/legacy/`)
**What changed:** Entities, “store events / calculate reports”, Crow’s foot, product vs variant vs recipe.
**Why:** teach people without a CS background; keep the schema from becoming a report dump.
**Related decisions:** [ADR-0001](decisions/0001-relational-sales-model.md)
