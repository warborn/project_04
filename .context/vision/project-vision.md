# Project Vision — Intenso Café

> The durable "why" behind Intenso Café. Agents read this to weigh trade-offs the way
> the team would. Keep it stable; it changes far less often than architecture.

## Problem

> **Drafted from facts.** Teaching session with the team (Jul–Aug 2026) and [README.md](../../README.md).

A neighborhood coffee shop near the team records sales in a small notebook. That is enough to take an order and forget it; it is not enough to see daily/weekly sales, which products to restock, or how people pay. The owner has **not** been interviewed. Everything below that is not in the notebook is a team hypothesis.

This repo is also how the team learns software (people without a CS background). Docs should stay explicit and linkable.

## What it is

> **Drafted from facts.**

Intenso Café is a **panel de ventas** for that shop. Shipped today: the admin **bitácora de órdenes** (prototype 4A) — list, filter, expand tickets, ingresos, ticket promedio, top products by units.

A second vision (static vitrine, local cart, WhatsApp checkout, Google Places) was sketched as “Actualmente / frontend” and is **not in this codebase**.

Admin user stories (gestionar ventas, top productos, ganancias, inventario, recetas, quién elaboró) describe a possible future, not the current app.

## Principles / non-negotiables

> **Drafted from facts.** Modeling session + [`.context/legacy/schema-decisions.md`](../legacy/schema-decisions.md).

- Store what happened; calculate summaries. Do not invent `daily_sales` tables.
- History of money and tickets must not be rewritten (snapshots, no hard-delete of payments).
- Say **ingresos**, never **ganancia**, until recipe costs and expenses exist.
- Schema should not block later ordering/sales features, and should not pretend to be a multi-shop SaaS.
- Prefer a small correct sales model over speculative inventory accounting.

> **Stub — team conversation needed.** How strongly “correctness of the register” should outrank shipping a POS or a public menu is a product call with the owner.

## Out of scope

> **Drafted from facts.** Explicit v1 cuts from the implementation plan.

- Login / sessions (Karla is stubbed)
- POS capture of new orders
- Gross-margin UI (no real ingredient costs)
- Custom date-range picker (Hoy / Ayer / 7 / 30 days only)
- Inventory movements, recipes, suppliers
- Multi-location / multi-tenant (that is an architectural fork)
- Treating Google Places reviews as a sales source of truth

> **Stub — team conversation needed.** Whether cancelled tickets belong in the owner’s reports; whether the business day ends at midnight or at close; whether a POS replaces the notebook or sits beside it.

## Success looks like

> **Drafted from facts.** Phase 1 goal: the notebook’s sales list is visible on a tablet as ingresos and tickets, without lying about profit.

> **Stub — team conversation needed.** Commercial success metrics (retention, ticket growth) need the owner.
