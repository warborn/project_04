# Database modeling 101 for the coffee shop

The screenshots provide a useful vision, but they are not yet confirmed business requirements. Since you have not interviewed the owner, treat each user story as a hypothesis.

The goal is not to predict every future feature. It is to model the stable business facts—orders, products, payments, and stock—in a way that lets new features be added without redesigning everything.

## 1. What database modeling means

A database model describes:

- What things the business needs to remember.
- How those things are related.
- What rules must always be true.
- Which information is recorded directly.
- Which information should be calculated.

For this project, the main things are likely:

- Employees or administrators
- Customers
- Products
- Orders
- Items included in orders
- Payments
- Ingredients or supplies
- Recipes
- Inventory movements

These are called entities. In a relational database, they usually become tables.

Properties of those entities become columns:

- A product has a name and price.
- An order has a date and status.
- A payment has an amount and method.

Connections between them become relationships:

- One order contains many order items.
- One product can appear in many order items.
- One order can have one or more payments.

Rules become database constraints:

- An order item must belong to an order.
- A quantity must be greater than zero.
- A payment cannot have a negative amount.
- An order number must be unique.

## 2. Begin with business events, not reports

The user stories mention reports such as:

- Daily sales
- Top-selling products
- Sales by payment method
- Profitability
- Current inventory

Those reports should usually not be the primary data stored in the database.

Instead, record the events that happened:

1. An employee created an order.
2. Products were added to it.
3. The customer paid.
4. Ingredients were consumed.
5. Inventory was replenished or adjusted.

Reports are calculated from those events.

For example:

```text
Recorded facts                         Calculated result

Orders + order items             ->    Daily sales
Order items grouped by product   ->    Top-selling products
Payments grouped by method       ->    Sales by payment method
Inventory movements              ->    Current stock
Sale price - ingredient cost     ->    Estimated gross profit
```

This is an important modeling principle:

> Store business facts. Calculate summaries from those facts.

A `daily_sales` table is usually unnecessary initially. It creates duplicated information that can become inconsistent with the underlying orders.

## 3. Three categories of data

### Reference data

Information that changes relatively slowly:

- Product categories
- Products
- Product variants
- Employees
- Payment methods
- Ingredients

### Transactional data

Information about something that happened:

- Orders
- Order items
- Payments
- Refunds
- Inventory movements
- Purchases

Transactional data should generally be preserved. A canceled order should normally be marked canceled, not deleted.

### Derived data

Information calculated from other data:

- Daily revenue
- Best-selling product
- Current inventory
- Average order value
- Gross profit

Derived data can start as database queries or views. If the application becomes large, summaries can later be cached or materialized.

## 4. A balanced conceptual model

This is a reasonable target model for your current vision:

```mermaid
erDiagram
    STAFF_USER ||--o{ ORDER : records
    CUSTOMER o|--o{ ORDER : places

    CATEGORY ||--o{ PRODUCT : groups
    PRODUCT ||--o{ PRODUCT_VARIANT : offers

    ORDER ||--|{ ORDER_ITEM : contains
    PRODUCT_VARIANT ||--o{ ORDER_ITEM : identifies

    ORDER ||--o{ PAYMENT : receives

    PRODUCT_VARIANT ||--o{ RECIPE_COMPONENT : requires
    INVENTORY_ITEM ||--o{ RECIPE_COMPONENT : participates_in

    INVENTORY_ITEM ||--o{ INVENTORY_MOVEMENT : has
    ORDER_ITEM o|--o{ INVENTORY_MOVEMENT : may_cause
    STAFF_USER ||--o{ INVENTORY_MOVEMENT : records
```

The symbols represent cardinality:

- `||` means exactly one.
- `o|` means zero or one.
- `o{` means zero or many.
- `|{` means one or many.

For example:

```text
ORDER ||--|{ ORDER_ITEM
```

means that one order contains one or more order items.

## 5. The sales model

### `staff_users`

Represents people allowed to operate or administer the application.

Possible fields:

- `id`
- `name`
- `email` or username
- `role`
- `is_active`
- `created_at`

Initially, `role` could have values such as:

- `admin`
- `cashier`

Do not create an elaborate permission system until the business needs one. However, always record which employee created or changed important sales records.

### `customers`

This should probably be optional.

Possible fields:

- `id`
- `name`
- `phone`
- `created_at`

A coffee shop may not identify every customer. Therefore, an order should be allowed to have no customer.

The user story “who created the order” is ambiguous. It could mean:

- Which customer placed it.
- Which employee registered it.

The model should support both:

```text
orders.customer_id          -> optional customer
orders.created_by_user_id   -> employee using the application
```

Avoid creating a fake customer named “General Customer.” A nullable customer relationship usually represents anonymous orders more accurately.

### `categories`

Examples:

- Coffee
- Cold drinks
- Bakery
- Breakfast

Possible fields:

- `id`
- `name`
- `is_active`

### `products`

Represents the conceptual menu item:

- Latte
- Cappuccino
- Brownie

Possible fields:

- `id`
- `category_id`
- `name`
- `description`
- `is_active`

Products that have already been sold should generally be deactivated rather than deleted. Deleting them could break historical reports.

### `product_variants`

Represents something that can be sold at a particular price:

- Small latte
- Medium latte
- Large latte

Possible fields:

- `id`
- `product_id`
- `name`
- `sku`
- `current_price`
- `is_active`

A simple product can have one default variant. Variants prevent you from later treating “small latte” and “large latte” as unrelated products.

If the owner confirms that products never have sizes or variations, this could initially be simplified. However, sizes are common enough in coffee shops that modeling variants is reasonable.

### `orders`

The order header describes the entire sale.

Possible fields:

- `id`
- `order_number`
- `customer_id`, nullable
- `created_by_user_id`
- `status`
- `ordered_at`
- `closed_at`
- `subtotal`
- `discount_total`
- `tax_total`
- `total`
- `notes`

Possible statuses:

- `open`
- `completed`
- `cancelled`

Payment status should not necessarily be mixed with order status. An order can be operationally completed while its payment has a separate state.

Use timestamps rather than storing only a date. The application can turn a timestamp into daily, weekly, or monthly periods.

You also need to confirm the business timezone and what “today” means. A business day does not always end at midnight.

### `order_items`

An order is not directly connected to a list of products. The connecting table is `order_items`.

Possible fields:

- `id`
- `order_id`
- `product_variant_id`
- `quantity`
- `unit_price`
- `discount_amount`
- `line_total`
- `product_name_snapshot`
- `variant_name_snapshot`

Consider this order:

```text
Order #1043
- 2 medium lattes
- 1 brownie
```

That becomes:

- One row in `orders`.
- Two rows in `order_items`.

Do not store the products as JSON, comma-separated text, or columns such as `product_1`, `product_2`, and `product_3`. Those approaches make reporting and validation difficult.

#### Why store `unit_price` on the order item?

The variant might currently cost $60, but it may have cost $50 when the order was created.

If reports read only `product_variants.current_price`, changing the menu price would change the apparent value of historical sales.

Therefore:

```text
product_variants.current_price = price offered today
order_items.unit_price         = price charged during that sale
```

The same reasoning supports keeping a product-name snapshot. Historical receipts should not unexpectedly change when a product is renamed.

## 6. Payment modeling

Use a separate `payments` table instead of putting only `payment_method` on the order.

Possible fields:

- `id`
- `order_id`
- `method`
- `amount`
- `status`
- `paid_at`
- `external_reference`
- `recorded_by_user_id`

Methods could include:

- Cash
- Card
- Bank transfer

This supports split payments:

```text
Order total: $150
- $100 cash
- $50 card
```

It also supports reporting by payment method without duplicating an order.

Refunds should eventually be represented explicitly. Do not delete or silently modify the original payment because that destroys the financial history.

## 7. Inventory should be modeled as a ledger

A basic implementation might add `current_quantity` to each ingredient. That shows the current value but does not explain how it got there.

A stronger design records inventory movements:

```text
+10 kg  Purchase
-2 kg   Recipe consumption
-1 kg   Waste
+0.5 kg Manual correction
```

Current stock is then:

```text
sum of all inventory movements
```

This works like a bank account:

- The balance is useful.
- The transaction history explains the balance.

### `inventory_items`

Examples:

- Coffee beans
- Milk
- Chocolate powder
- Cups
- Brownies

Possible fields:

- `id`
- `name`
- `base_unit`
- `reorder_level`
- `is_active`

Base units could be:

- grams
- milliliters
- pieces

Choose one base unit per inventory item. For example, purchase milk in liters but consume it in milliliters, converting purchases to the base unit.

### `recipe_components`

Connects a sellable variant with the raw materials it consumes.

Example:

```text
Medium latte
- 18 grams coffee beans
- 250 milliliters milk
- 1 cup
```

Possible fields:

- `product_variant_id`
- `inventory_item_id`
- `quantity_required`

This relationship is many-to-many:

- One product uses multiple ingredients.
- One ingredient can be used by multiple products.

### `inventory_movements`

Possible fields:

- `id`
- `inventory_item_id`
- `movement_type`
- `quantity`
- `unit_cost`
- `occurred_at`
- `order_item_id`, nullable
- `recorded_by_user_id`
- `notes`

Movement types might include:

- `opening_stock`
- `purchase`
- `sale_consumption`
- `waste`
- `adjustment`
- `return`

Inventory is significantly more complicated than sales. Before implementing it, ask how accurately the owner wants to track:

- Ingredients
- Packaging
- Prepared food
- Waste
- Purchases
- Physical stock counts

## 8. “Profit” requires a business definition

The user story about ganancias sounds simple, but it can mean several different things.

### Revenue

Money earned from completed sales:

```text
Sales - refunds
```

### Gross profit

Revenue minus the cost of the products sold:

```text
Revenue - ingredient and packaging costs
```

### Net profit

Gross profit minus operating expenses:

```text
Gross profit
- rent
- wages
- electricity
- internet
- equipment
- other expenses
```

Orders alone can calculate revenue. They cannot calculate true net profit.

Recipe and ingredient costs can estimate gross profit, but you must also decide how ingredient cost changes are handled. For example, coffee beans purchased this month may cost more than last month.

A practical progression is:

1. Implement reliable revenue reporting.
2. Add inventory purchases and current ingredient costs.
3. Estimate product cost and gross margin.
4. Add operating expenses only if the owner actually wants accounting-like functionality.

Do not label revenue as profit.

## 9. Reports supported by this model

### Sales by day, week, or month

Use completed orders grouped by their local date.

### Top-selling products

Group completed order items by product and add their quantities.

Be careful about the meaning of “top”:

- Most units sold
- Highest revenue
- Highest gross profit

These can produce different rankings.

### Order list

Join:

- Order
- Employee
- Optional customer
- Order items
- Products
- Payments

### Sales by payment method

Group successful payments by method.

### Materials used by each product

Join product variants with recipe components and inventory items.

### Current inventory

Add all movements for each inventory item.

### Product profitability

Combine:

- Historical selling price
- Quantity sold
- Recipe quantities
- Historical ingredient costs

This is one of the more advanced reports because both sale prices and ingredient costs change over time.

## 10. Features that can be added later

A well-structured relational model can be extended without adding every possible table now.

### Product additions and customizations

Later add:

- `modifier_groups`
- `modifiers`
- `order_item_modifiers`

Examples include extra espresso, alternative milk, or no sugar.

### Discounts and promotions

Initially, simple discount totals may be enough. Later add promotion and discount-allocation tables.

### Refunds

Add refunds connected to payments and, when necessary, refunded order items.

### Suppliers and purchases

Add:

- `suppliers`
- `purchases`
- `purchase_items`

Purchase items can generate positive inventory movements.

### Multiple locations

Do not add multi-location complexity merely because it is theoretically possible.

However, decide early whether you are:

- Building software for this single coffee shop, or
- Building a product that many independent coffee shops will use.

A reusable SaaS product requires tenant isolation and probably locations. That is a major architectural decision, not a small future feature.

### Google Places

Google Places information is mostly separate from sales.

You might store:

- Google Place ID
- Last synchronization time
- A temporary cache of reviews

Google should remain the source of truth for its review data.

## 11. Important integrity rules

The database should help prevent invalid states:

- Order numbers must be unique.
- Quantities must be greater than zero.
- Prices and monetary values must use decimal types, not floating-point types.
- Every order item must belong to an order.
- Every payment must belong to an order.
- Product references must be valid.
- Deactivated products cannot be added to new orders.
- Existing financial transactions should not be hard-deleted.
- Canceled orders must not count as completed sales.
- Successful payments for an order should reconcile with its amount due.

Use database foreign keys and constraints for these rules. Application validation alone is not enough.

## 12. Questions to ask the owner

Before finalizing the model, observe the business and ask about its real workflow.

### Ordering

- Is every purchase registered as an order?
- Is payment collected before or after preparation?
- Does the shop need customer names?
- Are there dine-in, takeaway, and delivery orders?
- Can an order be edited after payment?
- How are cancellations and refunds handled?
- Can customers make partial or split payments?

### Products

- Are there sizes?
- Are there optional additions?
- Are there combos?
- Can employees change prices manually?
- Are prices tax-inclusive?
- Are tips accepted?

### Payments

- Which payment methods are used?
- Do they need to record card terminals separately?
- Do transfers have reference numbers?
- How is the cash drawer reconciled?

### Inventory

- What does the owner actually want to count?
- In which units are items purchased and consumed?
- Are recipes standardized?
- Is waste currently measured?
- How often is physical inventory counted?
- Do they need supplier and purchasing records?
- Do they need low-stock alerts?

### Reporting

- What does the owner mean by “sales”?
- What does the owner mean by “profit”?
- Which reports affect real decisions?
- Does the business day end at midnight?
- Should canceled and refunded orders appear in reports?

### Users

- Who will use the system?
- Can cashiers see financial reports?
- Who can change prices?
- Who can cancel sales?
- Should changes be auditable?

One of the most valuable activities is simply watching the notebook process for an hour. The actual workflow often reveals requirements that interviews miss.

## 13. Recommended implementation phases

### Phase 1: Reliable sales register

Implement:

- Staff users
- Categories
- Products and variants
- Orders
- Order items
- Payments
- Basic sales reports

This directly replaces the notebook.

### Phase 2: Operational improvements

Add confirmed needs such as:

- Customers
- Cancellations and refunds
- Discounts
- Product modifiers
- Cash reconciliation

### Phase 3: Inventory

Add:

- Inventory items
- Units
- Recipes
- Inventory movements
- Suppliers and purchases
- Waste and stock counts

### Phase 4: Financial analysis

Add:

- Historical ingredient costs
- Cost of goods sold
- Gross margin reports
- Operating expenses, only if required

## The central recommendation

Build a small but structurally correct sales model first:

```text
Staff
Products -> Variants
Customers (optional)
Orders -> Order items
Orders -> Payments
```

Design inventory as a separate extension:

```text
Variants -> Recipes -> Inventory items -> Inventory movements
```

This is not over-engineered, but it preserves the paths needed for the user stories you already have.

The next useful step would be converting this conceptual model into a logical schema with exact tables, columns, primary keys, foreign keys, and sample records.
