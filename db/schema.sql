-- Coffee shop schema (temporary / exploratory)
-- Target: PostgreSQL 17
-- Load with: psql -d coffeeshop_dev -f db/schema.sql

BEGIN;

-- ---------------------------------------------------------------------------
-- Shared helpers
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at := now();
    RETURN NEW;
END;
$$;

-- ---------------------------------------------------------------------------
-- Reference data: people
-- ---------------------------------------------------------------------------

CREATE TABLE staff_users (
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    full_name       TEXT        NOT NULL CHECK (length(btrim(full_name)) > 0),
    email           TEXT        NOT NULL,
    password_hash   TEXT,
    role            TEXT        NOT NULL CHECK (role IN ('admin', 'cashier', 'barista')),
    is_active       BOOLEAN     NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT staff_users_email_key UNIQUE (email)
);

COMMENT ON TABLE staff_users IS 'People allowed to operate the application (owner, cashiers, baristas).';
COMMENT ON COLUMN staff_users.password_hash IS 'Nullable until the auth stack is chosen. Never store plain passwords.';

CREATE TRIGGER staff_users_set_updated_at
    BEFORE UPDATE ON staff_users
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE customers (
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    full_name       TEXT        NOT NULL CHECK (length(btrim(full_name)) > 0),
    phone           TEXT,
    email           TEXT,
    notes           TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE customers IS 'Optional. Anonymous walk-in sales leave orders.customer_id NULL.';

CREATE UNIQUE INDEX customers_phone_key ON customers (phone) WHERE phone IS NOT NULL;

CREATE TRIGGER customers_set_updated_at
    BEFORE UPDATE ON customers
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------------------------------------------------------------------------
-- Reference data: menu
-- ---------------------------------------------------------------------------

CREATE TABLE categories (
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name            TEXT        NOT NULL,
    description     TEXT,
    display_order   INTEGER     NOT NULL DEFAULT 0,
    is_active       BOOLEAN     NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT categories_name_key UNIQUE (name)
);

COMMENT ON TABLE categories IS 'Menu sections: hot drinks, cold drinks, bakery, breakfast.';

CREATE TRIGGER categories_set_updated_at
    BEFORE UPDATE ON categories
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE products (
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    category_id     BIGINT      NOT NULL REFERENCES categories (id) ON DELETE RESTRICT,
    name            TEXT        NOT NULL,
    description     TEXT,
    is_active       BOOLEAN     NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT products_category_id_name_key UNIQUE (category_id, name)
);

COMMENT ON TABLE products IS 'The conceptual menu item (Latte, Brownie). Not directly sellable: see product_variants.';
COMMENT ON COLUMN products.is_active IS 'Retire products by deactivating them; deleting would break historical reports.';

CREATE INDEX products_category_id_idx ON products (category_id);

CREATE TRIGGER products_set_updated_at
    BEFORE UPDATE ON products
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE product_variants (
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    product_id      BIGINT        NOT NULL REFERENCES products (id) ON DELETE CASCADE,
    name            TEXT          NOT NULL,
    sku             TEXT,
    current_price   NUMERIC(12,2) NOT NULL CHECK (current_price >= 0),
    is_default      BOOLEAN       NOT NULL DEFAULT FALSE,
    is_active       BOOLEAN       NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ   NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ   NOT NULL DEFAULT now(),
    CONSTRAINT product_variants_product_id_name_key UNIQUE (product_id, name)
);

COMMENT ON TABLE product_variants IS 'The thing actually sold and priced (Small/Medium/Large Latte). Simple products get one "Standard" variant.';
COMMENT ON COLUMN product_variants.current_price IS 'Price offered today. Historical prices live in order_items.unit_price.';

CREATE UNIQUE INDEX product_variants_sku_key ON product_variants (sku) WHERE sku IS NOT NULL;
CREATE UNIQUE INDEX product_variants_one_default_per_product ON product_variants (product_id) WHERE is_default;

CREATE TRIGGER product_variants_set_updated_at
    BEFORE UPDATE ON product_variants
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------------------------------------------------------------------------
-- Transactional data: sales
-- ---------------------------------------------------------------------------

CREATE TABLE orders (
    id                  BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    order_number        TEXT          NOT NULL,
    customer_id         BIGINT        REFERENCES customers (id) ON DELETE SET NULL,
    created_by_user_id  BIGINT        NOT NULL REFERENCES staff_users (id) ON DELETE RESTRICT,
    status              TEXT          NOT NULL DEFAULT 'open'
                                      CHECK (status IN ('open', 'completed', 'cancelled')),
    channel             TEXT          NOT NULL DEFAULT 'takeaway'
                                      CHECK (channel IN ('dine_in', 'takeaway', 'delivery')),
    ordered_at          TIMESTAMPTZ   NOT NULL DEFAULT now(),
    closed_at           TIMESTAMPTZ,
    subtotal            NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (subtotal >= 0),
    discount_total      NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (discount_total >= 0),
    tax_total           NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (tax_total >= 0),
    total               NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (total >= 0),
    notes               TEXT,
    created_at          TIMESTAMPTZ   NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ   NOT NULL DEFAULT now(),
    CONSTRAINT orders_order_number_key UNIQUE (order_number),
    CONSTRAINT orders_closed_after_ordered CHECK (closed_at IS NULL OR closed_at >= ordered_at),
    CONSTRAINT orders_completed_requires_closed_at CHECK (status <> 'completed' OR closed_at IS NOT NULL)
);

COMMENT ON TABLE orders IS 'One sale. The header; the sold lines live in order_items.';
COMMENT ON COLUMN orders.created_by_user_id IS 'Employee who registered the order, distinct from the customer who placed it.';
COMMENT ON COLUMN orders.ordered_at IS 'Timestamp, not a date. Daily/weekly/monthly reports derive periods from it in the shop timezone.';

CREATE INDEX orders_ordered_at_idx ON orders (ordered_at);
CREATE INDEX orders_status_ordered_at_idx ON orders (status, ordered_at);
CREATE INDEX orders_created_by_user_id_idx ON orders (created_by_user_id);
CREATE INDEX orders_customer_id_idx ON orders (customer_id) WHERE customer_id IS NOT NULL;

CREATE TRIGGER orders_set_updated_at
    BEFORE UPDATE ON orders
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE order_items (
    id                      BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    order_id                BIGINT        NOT NULL REFERENCES orders (id) ON DELETE CASCADE,
    product_variant_id      BIGINT        NOT NULL REFERENCES product_variants (id) ON DELETE RESTRICT,
    quantity                INTEGER       NOT NULL CHECK (quantity > 0),
    unit_price              NUMERIC(12,2) NOT NULL CHECK (unit_price >= 0),
    discount_amount         NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (discount_amount >= 0),
    line_total              NUMERIC(12,2) GENERATED ALWAYS AS (quantity * unit_price - discount_amount) STORED,
    product_name_snapshot   TEXT          NOT NULL,
    variant_name_snapshot   TEXT          NOT NULL,
    notes                   TEXT,
    created_at              TIMESTAMPTZ   NOT NULL DEFAULT now()
);

COMMENT ON TABLE order_items IS 'One line per variant sold. Never store products as JSON or product_1/product_2 columns.';
COMMENT ON COLUMN order_items.unit_price IS 'Price charged at sale time, so menu price changes do not rewrite history.';
COMMENT ON COLUMN order_items.product_name_snapshot IS 'Name at sale time, so renaming a product does not rewrite old receipts.';

CREATE INDEX order_items_order_id_idx ON order_items (order_id);
CREATE INDEX order_items_product_variant_id_idx ON order_items (product_variant_id);

CREATE TABLE payments (
    id                      BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    order_id                BIGINT        NOT NULL REFERENCES orders (id) ON DELETE RESTRICT,
    method                  TEXT          NOT NULL CHECK (method IN ('cash', 'card', 'transfer', 'other')),
    amount                  NUMERIC(12,2) NOT NULL CHECK (amount > 0),
    status                  TEXT          NOT NULL DEFAULT 'completed'
                                          CHECK (status IN ('pending', 'completed', 'failed', 'refunded')),
    paid_at                 TIMESTAMPTZ   NOT NULL DEFAULT now(),
    external_reference      TEXT,
    recorded_by_user_id     BIGINT        REFERENCES staff_users (id) ON DELETE SET NULL,
    notes                   TEXT,
    created_at              TIMESTAMPTZ   NOT NULL DEFAULT now()
);

COMMENT ON TABLE payments IS 'Money received for an order. Several rows per order support split payments (part cash, part card).';
COMMENT ON COLUMN payments.external_reference IS 'Card terminal or bank transfer reference, when the shop records one.';

CREATE INDEX payments_order_id_idx ON payments (order_id);
CREATE INDEX payments_method_paid_at_idx ON payments (method, paid_at);

-- ---------------------------------------------------------------------------
-- Inventory: items, recipes and the movement ledger
-- ---------------------------------------------------------------------------

CREATE TABLE inventory_items (
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name            TEXT          NOT NULL,
    base_unit       TEXT          NOT NULL CHECK (base_unit IN ('g', 'ml', 'piece')),
    reorder_level   NUMERIC(12,3) NOT NULL DEFAULT 0 CHECK (reorder_level >= 0),
    is_active       BOOLEAN       NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ   NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ   NOT NULL DEFAULT now(),
    CONSTRAINT inventory_items_name_key UNIQUE (name)
);

COMMENT ON TABLE inventory_items IS 'Raw materials and packaging: coffee beans, milk, cups, lids.';
COMMENT ON COLUMN inventory_items.base_unit IS 'One unit per item. Purchases in litres/kilos are converted to ml/g on the way in.';

CREATE TRIGGER inventory_items_set_updated_at
    BEFORE UPDATE ON inventory_items
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE recipe_components (
    id                  BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    product_variant_id  BIGINT        NOT NULL REFERENCES product_variants (id) ON DELETE CASCADE,
    inventory_item_id   BIGINT        NOT NULL REFERENCES inventory_items (id) ON DELETE RESTRICT,
    quantity_required   NUMERIC(12,3) NOT NULL CHECK (quantity_required > 0),
    created_at          TIMESTAMPTZ   NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ   NOT NULL DEFAULT now(),
    CONSTRAINT recipe_components_variant_item_key UNIQUE (product_variant_id, inventory_item_id)
);

COMMENT ON TABLE recipe_components IS 'Resolves the many-to-many between variants and inventory items: how much of each ingredient one unit consumes.';
COMMENT ON COLUMN recipe_components.quantity_required IS 'Expressed in the inventory item base_unit.';

CREATE INDEX recipe_components_inventory_item_id_idx ON recipe_components (inventory_item_id);

CREATE TRIGGER recipe_components_set_updated_at
    BEFORE UPDATE ON recipe_components
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE inventory_movements (
    id                  BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    inventory_item_id   BIGINT        NOT NULL REFERENCES inventory_items (id) ON DELETE RESTRICT,
    movement_type       TEXT          NOT NULL CHECK (movement_type IN (
                            'opening_stock', 'purchase', 'sale_consumption',
                            'waste', 'adjustment', 'return')),
    quantity            NUMERIC(12,3) NOT NULL CHECK (quantity <> 0),
    unit_cost           NUMERIC(12,4) CHECK (unit_cost >= 0),
    occurred_at         TIMESTAMPTZ   NOT NULL DEFAULT now(),
    order_item_id       BIGINT        REFERENCES order_items (id) ON DELETE SET NULL,
    recorded_by_user_id BIGINT        REFERENCES staff_users (id) ON DELETE SET NULL,
    notes               TEXT,
    created_at          TIMESTAMPTZ   NOT NULL DEFAULT now()
);

COMMENT ON TABLE inventory_movements IS 'Append-only ledger. Current stock is the sum of an item movements, like a bank account balance.';
COMMENT ON COLUMN inventory_movements.quantity IS 'Positive adds stock (purchase, return), negative removes it (consumption, waste).';
COMMENT ON COLUMN inventory_movements.unit_cost IS 'Cost per base unit at that moment, used later for cost of goods sold.';
COMMENT ON COLUMN inventory_movements.order_item_id IS 'Set when the movement was caused by a sale; NULL for purchases, waste and corrections.';

CREATE INDEX inventory_movements_item_occurred_idx ON inventory_movements (inventory_item_id, occurred_at);
CREATE INDEX inventory_movements_order_item_id_idx ON inventory_movements (order_item_id) WHERE order_item_id IS NOT NULL;

-- ---------------------------------------------------------------------------
-- Derived data: reports are queries over the facts above, not stored tables
-- ---------------------------------------------------------------------------

CREATE VIEW v_daily_sales AS
SELECT
    (o.ordered_at AT TIME ZONE 'America/Mexico_City')::date AS sales_date,
    count(*)                                                AS orders_count,
    sum(o.total)                                            AS revenue
FROM orders o
WHERE o.status = 'completed'
GROUP BY 1
ORDER BY 1;

COMMENT ON VIEW v_daily_sales IS 'Daily revenue in shop local time. Confirm the timezone and the business day cut-off with the owner.';

CREATE VIEW v_product_sales AS
SELECT
    p.id                            AS product_id,
    p.name                          AS product_name,
    c.name                          AS category_name,
    sum(oi.quantity)                AS units_sold,
    sum(oi.line_total)              AS revenue
FROM order_items oi
JOIN orders o           ON o.id = oi.order_id AND o.status = 'completed'
JOIN product_variants v ON v.id = oi.product_variant_id
JOIN products p         ON p.id = v.product_id
JOIN categories c       ON c.id = p.category_id
GROUP BY p.id, p.name, c.name;

COMMENT ON VIEW v_product_sales IS 'Ranking source. "Top" by units and "top" by revenue are different questions.';

CREATE VIEW v_sales_by_payment_method AS
SELECT
    pm.method,
    count(*)                                        AS payments_count,
    sum(pm.amount)                                  AS total_amount,
    round(100 * sum(pm.amount) / NULLIF(sum(sum(pm.amount)) OVER (), 0), 2) AS percentage
FROM payments pm
WHERE pm.status = 'completed'
GROUP BY pm.method;

CREATE VIEW v_current_inventory AS
SELECT
    i.id            AS inventory_item_id,
    i.name,
    i.base_unit,
    i.reorder_level,
    COALESCE(sum(m.quantity), 0)                              AS current_quantity,
    COALESCE(sum(m.quantity), 0) <= i.reorder_level           AS needs_restock
FROM inventory_items i
LEFT JOIN inventory_movements m ON m.inventory_item_id = i.id
GROUP BY i.id, i.name, i.base_unit, i.reorder_level;

COMMENT ON VIEW v_current_inventory IS 'Stock on hand derived from the movement ledger instead of a mutable counter column.';

COMMIT;
