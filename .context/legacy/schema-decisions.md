# Coffee shop — schema reference and design decisions

Handoff document. It describes the database that currently exists in local Postgres, the reasoning behind each decision, and the boundaries we deliberately left open. Anyone starting the backend or frontend implementation should be able to work from this document alone.

- **Source of truth:** `tmp/schema.sql` (PostgreSQL 17)
- **Local database:** `coffeeshop_dev`, currently empty
- **Recreate it:** `dropdb --if-exists coffeeshop_dev && createdb coffeeshop_dev && psql -d coffeeshop_dev -v ON_ERROR_STOP=1 -f tmp/schema.sql`
- **Conceptual background:** `tmp/database-modeling-101.md`

---

## 1. Project context

A small neighborhood coffee shop currently records sales in a paper notebook. We are building software to replace that. The owner has **not** been interviewed yet, so every requirement below comes from our own team's user stories and should be treated as a hypothesis, not a confirmed need.

The user stories we designed against:

- Manage sales and see daily/weekly/monthly totals
- See the list of orders, including who registered each one
- See the top-selling products
- See profitability
- See sales split by payment method
- Manage product inventory
- See which raw materials go into each product

The stated design goal was a **balance**: not a minimal schema that blocks these features later, and not a speculative one full of tables we may never use. The schema below implements the sales side fully and the inventory side structurally, while leaving clearly marked extension points.

---

## 2. The three principles behind the design

### 2.1 Store business events, calculate reports

The database records what *happened*: an order was created, items were added, money was received, stock moved. Every report in the user stories is a query over those facts.

There is no `daily_sales` table. A stored summary can drift out of sync with the orders it summarizes, and it answers only the exact question it was built for. The four views in section 6 demonstrate the alternative.

### 2.2 History must not be rewritten

Money and sales records are historical claims. If changing today's menu price silently changed last month's revenue, the reports would be worthless.

Two mechanisms enforce this:

- **Snapshots.** `order_items` stores `unit_price`, `product_name_snapshot`, and `variant_name_snapshot` — the values as they were at the moment of sale.
- **Deletion protection.** Foreign keys use `ON DELETE RESTRICT` wherever deleting a parent row would orphan or alter financial history.

### 2.3 The database enforces the rules, not just the application

Application-level validation can be bypassed by a bug, a migration script, or a second service. Constraints live in the database so invalid data cannot exist regardless of who writes it. Every constraint listed in section 7 was tested by attempting to insert bad data and confirming Postgres rejected it.

---

## 3. Entity relationship diagram

```mermaid
erDiagram
    STAFF_USERS ||--o{ ORDERS : "registers"
    CUSTOMERS   o|--o{ ORDERS : "places"

    CATEGORIES ||--o{ PRODUCTS : "groups"
    PRODUCTS   ||--o{ PRODUCT_VARIANTS : "offers"

    ORDERS           ||--o{ ORDER_ITEMS : "contains"
    PRODUCT_VARIANTS ||--o{ ORDER_ITEMS : "is sold as"

    ORDERS      ||--o{ PAYMENTS : "receives"
    STAFF_USERS o|--o{ PAYMENTS : "records"

    PRODUCT_VARIANTS ||--o{ RECIPE_COMPONENTS : "requires"
    INVENTORY_ITEMS  ||--o{ RECIPE_COMPONENTS : "is used in"

    INVENTORY_ITEMS ||--o{ INVENTORY_MOVEMENTS : "has"
    ORDER_ITEMS     o|--o{ INVENTORY_MOVEMENTS : "may cause"
    STAFF_USERS     o|--o{ INVENTORY_MOVEMENTS : "records"
```

Crow's foot notation, read toward the symbol: `||` exactly one, `o|` zero or one, `o{` zero or many, `|{` one or many.

Every relationship stated in words:

1. An employee can register zero or many orders; each order is registered by exactly one employee.
2. A customer can place zero or many orders; each order belongs to zero or one customer.
3. A category can contain zero or many products; each product belongs to exactly one category.
4. A product can offer zero or many variants; each variant belongs to exactly one product.
5. An order can contain zero or many items; each item belongs to exactly one order.
6. A variant can appear in zero or many order items; each item refers to exactly one variant.
7. An order can receive zero or many payments; each payment belongs to exactly one order.
8. A variant can require zero or many recipe components; each component belongs to exactly one variant.
9. An inventory item can be used in zero or many recipe components; each component uses exactly one inventory item.
10. An inventory item can have zero or many movements; each movement affects exactly one inventory item.
11. An order item can cause zero or many inventory movements; each movement relates to zero or one order item.
12. An employee can record zero or many inventory movements; each movement is recorded by zero or one employee.

> Note on #5: the database allows an order with zero items because an order is created empty and filled line by line at the counter. The rule "a completed order must have at least one item" is a business rule for the application layer, or a deferred constraint if we later decide to enforce it in the database.

---

## 4. Conventions applied to every table

| Concern | Decision | Why |
| --- | --- | --- |
| Primary key | `BIGINT GENERATED ALWAYS AS IDENTITY` | SQL-standard, no sequence to manage by hand, `ALWAYS` prevents accidental manual inserts. `BIGINT` because order and movement rows accumulate forever. |
| Money | `NUMERIC(12,2)` | Exact decimal arithmetic. `FLOAT`/`REAL` cannot represent 0.10 exactly and will silently lose cents. |
| Inventory quantities | `NUMERIC(12,3)` | Three decimals cover grams and millilitres precisely. |
| Unit costs | `NUMERIC(12,4)` | Cost per gram is a fraction of a cent; extra precision avoids rounding drift when multiplied by recipe quantities. |
| Timestamps | `TIMESTAMPTZ` | Stores an absolute instant. Reports convert to shop local time when grouping by day. A plain `DATE` would make "yesterday's sales" ambiguous. |
| Audit columns | `created_at` everywhere; `updated_at` on mutable tables | `updated_at` is maintained by the `set_updated_at()` trigger, so the application cannot forget it. Append-only tables (`order_items`, `payments`, `inventory_movements`) have no `updated_at` on purpose. |
| Enumerations | `TEXT` + `CHECK (col IN (...))` | Easier to extend than a Postgres `ENUM` type, readable in exports, and understood by every diagramming tool. Trade-off: values are validated but not listed in a queryable table. |
| Soft retirement | `is_active BOOLEAN` on reference tables | Retire a product or ingredient without breaking the historical rows that point at it. |
| Naming | `snake_case`, plural tables, `<table_singular>_id` foreign keys | Predictable for ORMs and query writers. |

### Why `TEXT` instead of `VARCHAR(n)`

In Postgres they are the same type internally with no performance difference. An arbitrary length limit like `VARCHAR(50)` tends to be a guess that eventually fails on a real customer name, and changing it later requires a migration. Genuine limits are expressed as `CHECK` constraints instead.

---

## 5. Table reference

### 5.1 `staff_users` — who operates the system

| Column | Type | Notes |
| --- | --- | --- |
| `id` | bigint identity | PK |
| `full_name` | text, not null | Must not be blank |
| `email` | text, not null | Unique; doubles as the login identifier |
| `password_hash` | text, nullable | Nullable until the auth stack is chosen. Never store plain passwords. |
| `role` | text, not null | `admin`, `cashier`, `barista` |
| `is_active` | boolean, default true | Deactivate instead of deleting |
| `created_at`, `updated_at` | timestamptz | |

**Decision — a `role` column instead of a permissions system.** A three-person shop does not need roles, permissions, and role-permission join tables. One column covers today's need, and a full RBAC model can be introduced later without touching the sales tables.

**Decision — record the author on financial rows.** `orders.created_by_user_id` and `payments.recorded_by_user_id` exist so the owner can always answer "who registered this". This directly serves the user story about knowing who entered an order.

### 5.2 `customers` — optional, for named orders

| Column | Type | Notes |
| --- | --- | --- |
| `id` | bigint identity | PK |
| `full_name` | text, not null | Must not be blank |
| `phone` | text, nullable | Unique when present (partial unique index) |
| `email` | text, nullable | |
| `notes` | text, nullable | |
| `created_at`, `updated_at` | timestamptz | |

**Decision — anonymous sales use `NULL`, not a placeholder customer.** Most walk-in sales will have no customer. A fake "General Public" row would have to be excluded by hand from every customer report and would silently lump unrelated sales together. `orders.customer_id` is nullable instead.

**Decision — the phone uniqueness is a partial index.** `CREATE UNIQUE INDEX ... WHERE phone IS NOT NULL` allows many customers without a phone while preventing two customers from claiming the same number.

### 5.3 `categories` — menu sections

| Column | Type | Notes |
| --- | --- | --- |
| `id` | bigint identity | PK |
| `name` | text, not null | Unique |
| `description` | text, nullable | |
| `display_order` | integer, default 0 | Controls menu ordering in the UI |
| `is_active` | boolean, default true | |
| `created_at`, `updated_at` | timestamptz | |

**Decision — one category per product, not many.** A product-to-category join table would allow "Latte" to be both a Hot Drink and a Signature item, but it also makes every sales-by-category report double-count. One primary category is the simpler correct default. If flexible labeling is needed later, add a separate `tags` mechanism rather than making the category relationship many-to-many.

### 5.4 `products` — the conceptual menu item

| Column | Type | Notes |
| --- | --- | --- |
| `id` | bigint identity | PK |
| `category_id` | bigint, not null | → `categories.id`, `ON DELETE RESTRICT` |
| `name` | text, not null | Unique within its category |
| `description` | text, nullable | |
| `is_active` | boolean, default true | |
| `created_at`, `updated_at` | timestamptz | |

A product is not directly sellable and carries no price. "Latte" is a product; what a customer buys is a *variant* of it.

**Decision — uniqueness is `(category_id, name)`, not `name` alone.** A global unique name would prevent a "Chai" in Hot Drinks and a "Chai" in Cold Drinks, which is a legitimate menu.

### 5.5 `product_variants` — the sellable, priced thing

| Column | Type | Notes |
| --- | --- | --- |
| `id` | bigint identity | PK |
| `product_id` | bigint, not null | → `products.id`, `ON DELETE CASCADE` |
| `name` | text, not null | Unique within its product |
| `sku` | text, nullable | Unique when present |
| `current_price` | numeric(12,2), not null | ≥ 0. The price offered *today*. |
| `is_default` | boolean, default false | At most one per product (partial unique index) |
| `is_active` | boolean, default true | |
| `created_at`, `updated_at` | timestamptz | |

**Decision — always go through variants, even for simple products.** A brownie with no sizes gets one variant named "Standard". This costs one extra row and means the checkout code, the recipe code, and every report handle exactly one shape of data. The alternative — a price on `products` plus an optional variant table — creates two code paths and a permanent "which price wins?" question.

**What variants are not.** Oat milk, an extra espresso shot, or "no sugar" are **modifiers**, not variants. Modeling them as variants would multiply into a combinatorial explosion of rows. See section 8.1.

**Decision — variants cascade with their product.** A variant is meaningless without its product, so deleting the product removes them. Note that in practice the deletion will be blocked anyway if any variant has been sold, because `order_items` restricts it.

### 5.6 `orders` — the sale header

| Column | Type | Notes |
| --- | --- | --- |
| `id` | bigint identity | PK |
| `order_number` | text, not null | Unique. Human-facing ticket number. |
| `customer_id` | bigint, nullable | → `customers.id`, `ON DELETE SET NULL` |
| `created_by_user_id` | bigint, not null | → `staff_users.id`, `ON DELETE RESTRICT` |
| `status` | text, not null | `open`, `completed`, `cancelled`. Default `open`. |
| `channel` | text, not null | `dine_in`, `takeaway`, `delivery`. Default `takeaway`. |
| `ordered_at` | timestamptz, not null | When the order was opened |
| `closed_at` | timestamptz, nullable | When it was completed or cancelled |
| `subtotal`, `discount_total`, `tax_total`, `total` | numeric(12,2) | All ≥ 0, default 0 |
| `notes` | text, nullable | |
| `created_at`, `updated_at` | timestamptz | |

**Decision — a separate `order_number` from the primary key.** The `id` is an internal database concern; the ticket number is a business identifier that staff say out loud and may want formatted per day (`A-0001`). Keeping them separate means the numbering scheme can change without touching foreign keys.

**Decision — order status and payment status are separate concepts.** An order can be operationally `completed` while its money is `pending`. Merging them into one column produces impossible states like "paid but not prepared" having nowhere to live.

**Decision — money totals are stored, not computed.** `total` could be derived from the order items every time, but storing it records what the customer was actually charged, including any manual adjustment. The application is responsible for keeping it consistent with the lines; a future `CHECK` or trigger could enforce that once the rounding and tax rules are confirmed.

**Open question — the business day.** `ordered_at` is an absolute instant. Grouping it into "days" requires knowing the shop's timezone and whether the business day ends at midnight or at closing time. The current views assume `America/Mexico_City` and midnight; both need confirmation.

### 5.7 `order_items` — the sold lines

| Column | Type | Notes |
| --- | --- | --- |
| `id` | bigint identity | PK |
| `order_id` | bigint, not null | → `orders.id`, `ON DELETE CASCADE` |
| `product_variant_id` | bigint, not null | → `product_variants.id`, `ON DELETE RESTRICT` |
| `quantity` | integer, not null | > 0 |
| `unit_price` | numeric(12,2), not null | ≥ 0. Price **at the time of sale**. |
| `discount_amount` | numeric(12,2), default 0 | ≥ 0 |
| `line_total` | numeric(12,2) | **Generated**: `quantity * unit_price - discount_amount` |
| `product_name_snapshot` | text, not null | Product name at the time of sale |
| `variant_name_snapshot` | text, not null | Variant name at the time of sale |
| `notes` | text, nullable | "no sugar", "to go" |
| `created_at` | timestamptz | No `updated_at`: append-only |

This is the table that makes the whole model work. An order does not point at a list of products; it has many item rows, each pointing at one variant.

**Never** store the basket as JSON, a comma-separated string, or `product_1` / `product_2` / `product_3` columns. Those shapes make it impossible to ask "how many lattes did we sell" without parsing text, and they cannot be constrained or indexed.

**Decision — `line_total` is a generated column.** Postgres computes and stores it from the other three columns. It can never disagree with its inputs, and no application code can forget to update it.

**Decision — name snapshots are intentional duplication.** Normalization says the name lives in `products` and should not be repeated. We break that rule deliberately: a receipt printed in March must still read the way it did in March, even if the product is renamed in June. This is the standard exception — historical documents snapshot their contents.

### 5.8 `payments` — money received

| Column | Type | Notes |
| --- | --- | --- |
| `id` | bigint identity | PK |
| `order_id` | bigint, not null | → `orders.id`, `ON DELETE RESTRICT` |
| `method` | text, not null | `cash`, `card`, `transfer`, `other` |
| `amount` | numeric(12,2), not null | > 0 |
| `status` | text, not null | `pending`, `completed`, `failed`, `refunded`. Default `completed`. |
| `paid_at` | timestamptz, not null | |
| `external_reference` | text, nullable | Card terminal or bank transfer reference |
| `recorded_by_user_id` | bigint, nullable | → `staff_users.id`, `ON DELETE SET NULL` |
| `notes` | text, nullable | |
| `created_at` | timestamptz | No `updated_at`: append-only |

**Decision — a payments table, not a `payment_method` column on `orders`.** A single column cannot express "$100 cash and $50 card", which happens constantly in cash businesses. It also cannot record a transfer reference or the time the money actually arrived. This table serves the "sales by payment method" user story directly.

**Decision — payments block order deletion (`RESTRICT`), while order items do not (`CASCADE`).** The asymmetry is deliberate. Order items are part of the order document and have no meaning without it. A payment is a financial record: if money changed hands, no code path should be able to make it disappear. Cancel orders by setting `status = 'cancelled'`.

**Decision — `amount` must be positive; refunds are not negative payments.** Overloading this column with negatives would break every `SUM` in the reports. Refunds get their own table when we need them (section 8.3); `status = 'refunded'` is the interim marker.

### 5.9 `inventory_items` — raw materials and packaging

| Column | Type | Notes |
| --- | --- | --- |
| `id` | bigint identity | PK |
| `name` | text, not null | Unique |
| `base_unit` | text, not null | `g`, `ml`, `piece` |
| `reorder_level` | numeric(12,3), default 0 | Threshold for the low-stock flag |
| `is_active` | boolean, default true | |
| `created_at`, `updated_at` | timestamptz | |

**Decision — one base unit per item, fixed at the smallest practical scale.** Milk is bought in litres and consumed in millilitres. Storing both units invites unit-mismatch bugs where 2 is added to 500. Everything is converted to the base unit on the way in, so all arithmetic happens in one unit.

### 5.10 `recipe_components` — what each variant consumes

| Column | Type | Notes |
| --- | --- | --- |
| `id` | bigint identity | PK |
| `product_variant_id` | bigint, not null | → `product_variants.id`, `ON DELETE CASCADE` |
| `inventory_item_id` | bigint, not null | → `inventory_items.id`, `ON DELETE RESTRICT` |
| `quantity_required` | numeric(12,3), not null | > 0, in the item's `base_unit` |
| `created_at`, `updated_at` | timestamptz | |
| | | Unique on `(product_variant_id, inventory_item_id)` |

This is a **junction table**: it resolves the many-to-many relationship between variants and inventory items. One variant uses many ingredients; one ingredient is used by many variants. Neither side can hold the other's key, so a third table holds both — plus the quantity, which belongs to the pairing rather than to either side.

A medium latte:

```
product_variant: Latte / Mediano
  ├── Coffee beans   18 g
  ├── Milk          250 ml
  ├── Medium cup      1 piece
  └── Medium lid      1 piece
```

**Decision — the recipe hangs off the variant, not the product.** A large latte uses more coffee and more milk than a small one. Attaching recipes to the product would make cost-per-size impossible.

**Decision — zero components is allowed.** A bottled water bought for resale has no recipe. Its stock is decremented directly as a unit.

**Decision — the unique pair prevents duplicate lines.** Without it, "Milk 250 ml" and "Milk 250 ml" could both exist on one recipe and silently double the computed cost.

### 5.11 `inventory_movements` — the stock ledger

| Column | Type | Notes |
| --- | --- | --- |
| `id` | bigint identity | PK |
| `inventory_item_id` | bigint, not null | → `inventory_items.id`, `ON DELETE RESTRICT` |
| `movement_type` | text, not null | `opening_stock`, `purchase`, `sale_consumption`, `waste`, `adjustment`, `return` |
| `quantity` | numeric(12,3), not null | ≠ 0. Positive adds stock, negative removes it. |
| `unit_cost` | numeric(12,4), nullable | ≥ 0. Cost per base unit at that moment. |
| `occurred_at` | timestamptz, not null | |
| `order_item_id` | bigint, nullable | → `order_items.id`, `ON DELETE SET NULL` |
| `recorded_by_user_id` | bigint, nullable | → `staff_users.id`, `ON DELETE SET NULL` |
| `notes` | text, nullable | |
| `created_at` | timestamptz | Append-only |

**Decision — a ledger instead of a `current_quantity` counter.** A counter tells you the balance but not how it got there. When the number is wrong — and in a real shop it eventually will be — there is nothing to audit. The ledger works like a bank account: current stock is the sum of all movements, and every change carries a type, a timestamp, an author, and optionally the order item that caused it.

```
+10,000 g  purchase          (Monday, from supplier)
-18 g      sale_consumption  (order item #412)
-500 g     waste             (spilled bag)
+250 g     adjustment        (physical count correction)
```

**Decision — `unit_cost` lives on the movement.** Coffee bought in March may cost more than coffee bought in January. Recording the cost per movement is what will eventually make an honest cost-of-goods-sold calculation possible. A single `cost` column on `inventory_items` would only ever reflect the latest purchase.

**Decision — the link to `order_item_id` is nullable and `SET NULL`.** Purchases, waste, and corrections have no originating sale. The `SET NULL` rule means that even if an order is erased, the stock movement itself survives — the physical milk was still consumed.

---

## 6. Reporting views

The views are the working demonstration of "store facts, calculate reports". They are ordinary saved queries, not stored data, so they cannot drift out of sync. Drop or replace them freely.

| View | User story it serves | Notes |
| --- | --- | --- |
| `v_daily_sales` | Daily/weekly/monthly sales | Counts and revenue for `completed` orders, grouped by local date. Hardcodes `America/Mexico_City` — confirm with the owner. |
| `v_product_sales` | Top-selling products | Returns both `units_sold` and `revenue` per product, because "top by units" and "top by revenue" are different rankings and the user story does not say which. |
| `v_sales_by_payment_method` | Payment method proportions | Amount and percentage per method, over `completed` payments only. |
| `v_current_inventory` | Stock control | `SUM` over the movement ledger, plus a `needs_restock` flag comparing it to `reorder_level`. |

Cancelled orders and failed payments are excluded from every view. Whether cancellations should appear in reports at all is an open question for the owner.

---

## 7. Integrity rules, and how they were verified

Each rule below was tested against the live database by inserting invalid data and confirming Postgres rejected it.

| Rule | Mechanism |
| --- | --- |
| Order numbers are unique | `UNIQUE (order_number)` |
| Item quantities are positive | `CHECK (quantity > 0)` |
| A `completed` order must have a `closed_at` | `CHECK (status <> 'completed' OR closed_at IS NOT NULL)` |
| An order cannot close before it opened | `CHECK (closed_at IS NULL OR closed_at >= ordered_at)` |
| A product has at most one default variant | Partial unique index on `(product_id) WHERE is_default` |
| Payment methods are restricted to the known set | `CHECK (method IN (...))` |
| An order with payments cannot be deleted | FK `ON DELETE RESTRICT` |
| A variant that has been sold cannot be deleted | FK `ON DELETE RESTRICT` |
| An ingredient used in a recipe cannot be deleted | FK `ON DELETE RESTRICT` |
| Money is never a floating-point number | `NUMERIC(12,2)` throughout |
| `line_total` always matches its inputs | Generated column |

### Deletion behaviour, all thirteen foreign keys

| Child table | Column | Parent | On delete |
| --- | --- | --- | --- |
| `products` | `category_id` | `categories` | RESTRICT |
| `product_variants` | `product_id` | `products` | CASCADE |
| `orders` | `created_by_user_id` | `staff_users` | RESTRICT |
| `orders` | `customer_id` | `customers` | SET NULL |
| `order_items` | `order_id` | `orders` | CASCADE |
| `order_items` | `product_variant_id` | `product_variants` | RESTRICT |
| `payments` | `order_id` | `orders` | RESTRICT |
| `payments` | `recorded_by_user_id` | `staff_users` | SET NULL |
| `recipe_components` | `product_variant_id` | `product_variants` | CASCADE |
| `recipe_components` | `inventory_item_id` | `inventory_items` | RESTRICT |
| `inventory_movements` | `inventory_item_id` | `inventory_items` | RESTRICT |
| `inventory_movements` | `order_item_id` | `order_items` | SET NULL |
| `inventory_movements` | `recorded_by_user_id` | `staff_users` | SET NULL |

The pattern: **CASCADE** when the child is a part of the parent and meaningless alone, **RESTRICT** when deleting the parent would destroy or falsify history, **SET NULL** when the link is useful context but the child stands on its own.

### Indexes

Beyond the primary keys and unique constraints, indexes exist on every foreign key that will be filtered or joined in the reports, plus `orders (ordered_at)` and `orders (status, ordered_at)` for date-range queries and `payments (method, paid_at)` for the payment-method breakdown. These are cheap now and will matter once there is real data.

---

## 8. Deliberately not modeled yet

Each of these was considered and left out because the owner has not confirmed the need. The important claim is that adding any of them is **additive** — new tables and nullable columns, not a redesign of the sales core.

### 8.1 Product modifiers

Extra shot, oat milk, no sugar. Add `modifier_groups`, `modifiers`, and `order_item_modifiers`. The last one attaches chosen modifiers to a specific sold line, with its own price delta.

Right now, `order_items.notes` is the informal escape hatch. It is free text, so it cannot be priced or reported on — acceptable only until we know whether the shop charges for extras.

### 8.2 Discounts and promotions

`orders.discount_total` and `order_items.discount_amount` already hold the money. What is missing is the *reason*: a `promotions` table plus a link recording which promotion produced which discount. Add it when the owner runs actual promotions.

### 8.3 Refunds

Interim: `payments.status = 'refunded'`. Proper: a `refunds` table referencing the original payment and, where relevant, the specific order items returned. Never delete or edit the original payment row.

### 8.4 Suppliers and purchasing

`suppliers`, `purchases`, `purchase_items`. Each purchase item generates a positive `inventory_movement` carrying its real `unit_cost`. This is the prerequisite for trustworthy cost-of-goods-sold.

### 8.5 Cash drawer sessions

`cash_sessions` with opening float, closing count, and expected total from `payments WHERE method = 'cash'`. Worth asking about — reconciling the drawer is a daily pain point in cash businesses.

### 8.6 Operating expenses

Rent, wages, electricity. Required for *net* profit, and completely absent from the current model. See section 9.

### 8.7 Audit log

A generic `audit_log` of who changed what and when. The per-row `created_by` / `recorded_by` columns cover the important cases for now.

### 8.8 Multiple locations and multi-tenancy

Not modeled, and this is the one decision that is **not** cheaply additive. Building for one shop versus building a product that many shops subscribe to is an architectural fork: the latter needs tenant isolation on every table from the start.

**This question should be answered before the backend is written.** The current schema assumes a single shop.

### 8.9 Google Places

The existing static site pulls reviews and the map from Google Places. That data belongs to Google and is unrelated to sales. If anything is stored at all, store a `google_place_id` and an optional short-lived cache — never a copy treated as authoritative.

---

## 9. "Profit" needs a definition before it is built

The user story says the owner wants to see *ganancias*. That word covers three different numbers, and the current schema supports them to different degrees:

| Measure | Definition | Supported today? |
| --- | --- | --- |
| Revenue | Completed sales minus refunds | **Yes.** Orders and payments are enough. |
| Gross profit | Revenue minus ingredient and packaging cost | **Partially.** Needs recipes populated and real purchase costs in `inventory_movements.unit_cost`. |
| Net profit | Gross profit minus rent, wages, utilities | **No.** Requires the expenses table from 8.6. |

Suggested order of work: get revenue right first, then purchases and ingredient costs, then gross margin, and only add expenses if the owner genuinely wants accounting features rather than a sales register.

Do not label revenue as profit in the UI. It is the most common way this kind of dashboard misleads its owner.

---

## 10. Suggested implementation phases

**Phase 1 — replace the notebook.** `staff_users`, `categories`, `products`, `product_variants`, `orders`, `order_items`, `payments`, and the sales reports. Everything needed is already in the schema. This alone delivers most of the user stories.

**Phase 2 — operational needs, once confirmed.** Customers, cancellations and refunds, discounts, modifiers, cash sessions.

**Phase 3 — inventory.** Populate `inventory_items` and `recipe_components`, then start writing `inventory_movements` on each sale. Add suppliers and purchases. This phase is where the real operational discipline is required from the shop, so it should not be first.

**Phase 4 — financial analysis.** Historical ingredient costs, cost of goods sold, gross margin, and expenses if wanted.

---

## 11. Open questions for the owner

The schema encodes assumptions. These are the ones most likely to be wrong.

**Orders.** Is every purchase rung up, or are some sales informal? Is payment taken before or after preparation? Do they need customer names at all? Are dine-in, takeaway, and delivery distinctions real for them? Can an order be edited after payment? How are cancellations handled today?

**Products.** Do products have sizes? Are there paid extras? Combos? Can staff override a price at the counter? Are the displayed prices tax-inclusive? Are tips taken, and if so how are they recorded?

**Payments.** Which methods, exactly? Do they need to distinguish between card terminals? Do transfers carry a reference number? How is the cash drawer reconciled at close?

**Inventory.** What does the owner actually want to count — ingredients, packaging, finished goods, or nothing? In what units do they buy and consume? Are recipes standardized, or does each barista pour by eye? Is waste tracked? How often is stock counted physically?

**Reporting.** What does the owner mean by "sales" and by "profit"? Which numbers would actually change a decision? Does the business day end at midnight or at closing time? Should cancelled and refunded orders appear in reports?

**Users.** Who will use the system? Can a cashier see revenue? Who may change prices or cancel a sale?

The highest-value thing the team can do is spend an hour watching the notebook being used during a busy period. Observed workflow reveals requirements that interviews miss.

---

## 12. Files

| File | Purpose |
| --- | --- |
| `tmp/schema.sql` | The schema source, commented. Run this to build the database. |
| `tmp/schema_dump.sql` | `pg_dump --schema-only` export, for diagramming tools. |
| `tmp/database-modeling-101.md` | The teaching document: modeling concepts for non-technical team members. |
| `tmp/schema-decisions.md` | This document. |

Current state: the database `coffeeshop_dev` exists locally and is **empty**. It has 11 tables, 4 views, 13 foreign keys, and no seed data.
