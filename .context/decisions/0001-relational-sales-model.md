# ADR-0001: Relational sales model (orders, items, payments, snapshots)

- **Status:** Accepted
- **Date:** 2026-08-10
- **Deciders:** Team (modeling sessions Jul–Aug 2026); encoded in `db/schema.sql`

## Context

The shop writes sales in a notebook. The team wanted daily/weekly totals, order lists, top products, payment mix, and later inventory/profit **without** interviewing the owner yet. A schema that stored “daily sales” or a JSON cart would make those reports either duplicated or unqueryable. Teaching constraint: the model had to stay explainable.

Sources: [`.context/legacy/database-modeling-101.md`](../legacy/database-modeling-101.md), [`.context/legacy/schema-decisions.md`](../legacy/schema-decisions.md).

## Decision

Use a small relational sales core:

- `categories` 1—* `products` 1—* `product_variants` (the sellable priced row)
- `orders` 1—* `order_items` (each item points at a variant)
- `orders` 1—* `payments` (split cash/card/transfer)
- `order_items.unit_price`, `product_name_snapshot`, `variant_name_snapshot` freeze the receipt
- `staff_users` records who registered the order; `customers` is optional (NULL = anonymous)
- Reports are SQL/views over those facts (`v_daily_sales`, `v_product_sales`, …)
- Inventory (`inventory_items`, `recipe_components`, `inventory_movements`) is in the schema for later phases and unused in the app

Money uses `NUMERIC`. Deleting a payment or a sold variant is `RESTRICT`. Cancelled orders keep their rows with `status = 'cancelled'`.

## Alternatives considered

- **Daily_sales table / denormalized report rows** — rejected: they drift from tickets and answer only one question.
- **JSON basket or product_1..n columns** — rejected: cannot group or constrain.
- **`payment_method` on `orders` only** — rejected: cannot express split tender or a transfer reference.
- **Price only on `product_variants`** — rejected: menu edits would rewrite history.
- **ORM as the source of truth** — deferred: the team is learning SQL; `pg` + explicit queries match the schema they designed.

## Consequences

- **Positive:** bitácora and summary endpoints can be honest queries; later POS/inventory can attach without redesigning sales.
- **Negative / cost:** capturing an order needs several inserts; inventory/profit still need data discipline the shop may not have.
- **Follow-ups:** POS capture; refunds table; recipe costs before any “margen” UI; tenant/location only if the product is no longer one shop.
