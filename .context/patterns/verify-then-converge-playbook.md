# The Verify-then-Converge Loop — Intenso Café playbook

> **What this is.** The repo-instance half of the review-loop doctrine. The org-wide core —
> the loop, the verdict contract, the adjudication catalog, the operational reviewer layer —
> lives in [`verify-then-converge-core.md`](verify-then-converge-core.md) (kit-managed;
> upgraded by `ai-workflow-scaffold` — don't edit that one). THIS file is repo-owned and
> never touched by upgrades: it holds what only this repo knows. The always-on trigger is
> [`verify-then-converge.mdc`](../../.cursor/rules/verify-then-converge.mdc); the
> pasted-comment triage overlay is
> [`code-review.mdc`](../../.cursor/rules/code-review.mdc).
>
> Grow this file from real loop runs: every refuted finding whose class could recur, every
> incident, every reviewer false positive with a name. A playbook that names specific
> expected false positives pre-adjudicates them for free.

## Reviewer setup and consent

No reviewer config is committed. No GitHub App is the standing gate. Default is an in-house
adversarial pass. External bots (CodeRabbit, Copilot) only when the user pastes comments or
asks. Do not upload customer/notebook data to a third-party reviewer without an explicit ask.

## The gate, and what it does not check

- `npx tsc -b` in `frontend/` and `npx tsc --noEmit` in `backend/` when types change.
- Manual: bitácora load, expand a folio, Ingresos ignore `cancelled`.
- Postgres CHECKs/FKs on write (not exercised by the read-only bitácora).
- **Does not prove:** sales totals, timezone grouping, empty-state UX. There is **no test suite and no CI**.

## Front-load-mandatory subsystems

- Money path: `orders.total`, `order_items.line_total`, `payments.amount`, summary `revenue`.
- Status filtering: completed vs cancelled in list vs sidebar.
- Schema changes: FKs, `NUMERIC`, snapshots (ADR-0001).

POS/auth/inventory, when they exist, join this list.

## This repo's adjudication heuristics

- **“Localize hardcoded Spanish”** → Refute unless the user asked for i18n. Single-locale UI by design.
- **“Add an ORM”** → Skip/Escalate; team chose SQL in `pg` to learn the schema.
- **“Store current_price on the ticket”** → Apply the opposite: keep snapshots; do not read live menu price for history.
- **“Delete the cancelled order”** → Refute; use `status`.

## Per-stack finding taxonomy

Reviewers will nag about missing tests, missing i18n, Express error handling, and Tailwind arbitrary values. Verify tests/i18n against this playbook (often Skip/Refute). Still verify: Zod 400s, NUMERIC parsing, timezone `AT TIME ZONE 'America/Mexico_City'`, proxy `/api`. Static review cannot see seed data or whether “Hoy” matches Mexico City’s date.

## Incidents and convergence history

None yet. First loop run should add a paragraph here.
