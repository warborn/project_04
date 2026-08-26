import { Router } from "express";
import { addDays, dateQuery, dayCount, money, pool, SHOP_TIMEZONE } from "./query.ts";

export const salesRouter = Router();

salesRouter.get("/summary", async (req, res, next) => {
  try {
    const parsed = dateQuery.safeParse({ from: req.query.from, to: req.query.to });
    if (!parsed.success) {
      res.status(400).json({ error: "Parámetros inválidos", details: parsed.error.flatten() });
      return;
    }

    const { from, to } = parsed.data;
    const days = dayCount(from, to);
    const previousTo = addDays(from, -1);
    const previousFrom = addDays(previousTo, -(days - 1));

    const [current, previous, top] = await Promise.all([
      rangeStats(from, to),
      rangeStats(previousFrom, previousTo),
      topProducts(from, to),
    ]);

    const deltaPct =
      previous.revenue > 0
        ? Math.round(((current.revenue - previous.revenue) / previous.revenue) * 100)
        : null;

    res.json({
      from,
      to,
      previousFrom,
      previousTo,
      revenue: current.revenue,
      ordersCount: current.ordersCount,
      completedCount: current.completedCount,
      cancelledCount: current.cancelledCount,
      averageTicket: current.completedCount
        ? Math.round(current.revenue / current.completedCount)
        : 0,
      previousRevenue: previous.revenue,
      deltaPct,
      topProducts: top,
    });
  } catch (err) {
    next(err);
  }
});

async function rangeStats(from: string, to: string) {
  const result = await pool.query(
    `SELECT
       count(*) FILTER (WHERE status <> 'open')::int AS orders_count,
       count(*) FILTER (WHERE status = 'completed')::int AS completed_count,
       count(*) FILTER (WHERE status = 'cancelled')::int AS cancelled_count,
       COALESCE(sum(total) FILTER (WHERE status = 'completed'), 0) AS revenue
     FROM orders
     WHERE (ordered_at AT TIME ZONE $1)::date BETWEEN $2::date AND $3::date`,
    [SHOP_TIMEZONE, from, to],
  );
  const row = result.rows[0];
  return {
    ordersCount: Number(row.orders_count),
    completedCount: Number(row.completed_count),
    cancelledCount: Number(row.cancelled_count),
    revenue: money(row.revenue),
  };
}

async function topProducts(from: string, to: string) {
  const result = await pool.query(
    `SELECT
       oi.product_name_snapshot AS name,
       sum(oi.quantity)::int AS units
     FROM order_items oi
     JOIN orders o ON o.id = oi.order_id
     WHERE o.status = 'completed'
       AND (o.ordered_at AT TIME ZONE $1)::date BETWEEN $2::date AND $3::date
     GROUP BY oi.product_name_snapshot
     ORDER BY units DESC, name ASC
     LIMIT 5`,
    [SHOP_TIMEZONE, from, to],
  );
  return result.rows.map((row) => ({ name: row.name as string, units: Number(row.units) }));
}
