import { Router } from "express";
import { money, orderFilters, pool, SHOP_TIMEZONE } from "./query.ts";

export const ordersRouter = Router();

ordersRouter.get("/", async (req, res, next) => {
  try {
    const parsed = orderFilters.safeParse({
      from: req.query.from,
      to: req.query.to,
      channel: emptyToUndefined(req.query.channel),
      status: emptyToUndefined(req.query.status),
      q: emptyToUndefined(req.query.q),
    });

    if (!parsed.success) {
      res.status(400).json({ error: "Parámetros inválidos", details: parsed.error.flatten() });
      return;
    }

    const { from, to, channel, status, q } = parsed.data;
    const search = q?.trim() ? `%${q.trim()}%` : null;

    const totalInRange = await pool.query<{ count: string }>(
      `SELECT count(*)::text AS count
       FROM orders o
       WHERE (o.ordered_at AT TIME ZONE $1)::date BETWEEN $2::date AND $3::date`,
      [SHOP_TIMEZONE, from, to],
    );

    const ordersResult = await pool.query(
      `SELECT
         o.id,
         o.order_number,
         o.channel,
         o.status,
         o.ordered_at,
         o.closed_at,
         o.total,
         o.notes,
         s.id AS staff_id,
         s.full_name AS staff_name,
         (o.ordered_at AT TIME ZONE $1)::date AS local_date
       FROM orders o
       JOIN staff_users s ON s.id = o.created_by_user_id
       WHERE (o.ordered_at AT TIME ZONE $1)::date BETWEEN $2::date AND $3::date
         AND ($4::text IS NULL OR o.channel = $4)
         AND ($5::text IS NULL OR o.status = $5)
         AND (
           $6::text IS NULL
           OR o.order_number ILIKE $6
           OR EXISTS (
             SELECT 1
             FROM order_items oi
             WHERE oi.order_id = o.id
               AND (
                 oi.product_name_snapshot ILIKE $6
                 OR oi.variant_name_snapshot ILIKE $6
               )
           )
         )
       ORDER BY o.ordered_at DESC, o.id DESC`,
      [SHOP_TIMEZONE, from, to, channel ?? null, status ?? null, search],
    );

    const ids = ordersResult.rows.map((row) => row.id);
    const itemsByOrder = new Map<string, ReturnType<typeof mapItem>[]>();
    const paymentsByOrder = new Map<string, ReturnType<typeof mapPayment>[]>();

    if (ids.length > 0) {
      const items = await pool.query(
        `SELECT
           order_id,
           quantity,
           unit_price,
           line_total,
           product_name_snapshot,
           variant_name_snapshot
         FROM order_items
         WHERE order_id = ANY($1::bigint[])
         ORDER BY id`,
        [ids],
      );
      for (const row of items.rows) {
        const key = String(row.order_id);
        const list = itemsByOrder.get(key) ?? [];
        list.push(mapItem(row));
        itemsByOrder.set(key, list);
      }

      const payments = await pool.query(
        `SELECT order_id, method, amount, status, external_reference
         FROM payments
         WHERE order_id = ANY($1::bigint[])
         ORDER BY id`,
        [ids],
      );
      for (const row of payments.rows) {
        const key = String(row.order_id);
        const list = paymentsByOrder.get(key) ?? [];
        list.push(mapPayment(row));
        paymentsByOrder.set(key, list);
      }
    }

    res.json({
      totalInRange: Number(totalInRange.rows[0]?.count ?? 0),
      orders: ordersResult.rows.map((row) => {
        const id = String(row.id);
        return {
          id,
          orderNumber: row.order_number,
          channel: row.channel,
          status: row.status,
          orderedAt: row.ordered_at,
          closedAt: row.closed_at,
          localDate: isoDate(row.local_date),
          total: money(row.total),
          notes: row.notes,
          createdBy: { id: String(row.staff_id), fullName: row.staff_name },
          items: itemsByOrder.get(id) ?? [],
          payments: paymentsByOrder.get(id) ?? [],
        };
      }),
    });
  } catch (err) {
    next(err);
  }
});

function emptyToUndefined(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed.length === 0 ? undefined : trimmed;
}

function isoDate(value: Date | string): string {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value).slice(0, 10);
}

function mapItem(row: {
  quantity: number;
  unit_price: string;
  line_total: string;
  product_name_snapshot: string;
  variant_name_snapshot: string;
}) {
  return {
    quantity: Number(row.quantity),
    productName: row.product_name_snapshot,
    variantName: row.variant_name_snapshot,
    unitPrice: money(row.unit_price),
    lineTotal: money(row.line_total),
  };
}

function mapPayment(row: {
  method: string;
  amount: string;
  status: string;
  external_reference: string | null;
}) {
  return {
    method: row.method,
    amount: money(row.amount),
    status: row.status,
    externalReference: row.external_reference,
  };
}
