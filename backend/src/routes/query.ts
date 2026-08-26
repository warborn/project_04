import { z } from "zod";
import { pool, SHOP_TIMEZONE } from "../db.ts";

export const dateQuery = z.object({
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export const orderFilters = dateQuery.extend({
  channel: z.enum(["dine_in", "takeaway", "delivery"]).optional(),
  status: z.enum(["completed", "cancelled", "open"]).optional(),
  q: z.string().optional(),
});

export function money(value: string | number | null): number {
  return value == null ? 0 : Number(value);
}

export function addDays(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function dayCount(from: string, to: string): number {
  const a = new Date(`${from}T00:00:00Z`);
  const b = new Date(`${to}T00:00:00Z`);
  return Math.round((b.getTime() - a.getTime()) / 86_400_000) + 1;
}

export { pool, SHOP_TIMEZONE };
