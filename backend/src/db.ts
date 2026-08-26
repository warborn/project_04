import pg from "pg";

const { Pool } = pg;

const databaseUrl =
  process.env.DATABASE_URL ?? "postgres://ivanmunguia@localhost:5432/coffeeshop_dev";

export const pool = new Pool({ connectionString: databaseUrl });

export const SHOP_TIMEZONE = process.env.SHOP_TIMEZONE ?? "America/Mexico_City";
