import "dotenv/config";
import { pool, SHOP_TIMEZONE } from "./db.ts";

const PRODUCTS: Record<string, Record<string, number>> = {
  Americano: { Chico: 45, Grande: 58 },
  "Capuchino / Latte natural": { Chico: 58, Grande: 72 },
  "Moka Intenso": { Chico: 68, Grande: 82 },
  Chocolate: { Chico: 60, Grande: 74 },
  "Té de la casa": { Chico: 48, Grande: 58 },
  "Frappé gourmet": { Chico: 82, Grande: 98 },
  "Frappé tradicional": { Chico: 78, Grande: 92 },
  Chamoyada: { Estándar: 75 },
  "Smoothie de mango": { Chico: 74, Grande: 88 },
  "Soda italiana": { Estándar: 38 },
  Citrus: { Estándar: 55 },
  "Crepa Nutella": { Estándar: 95 },
  "Crepa INTENSA": { Estándar: 128 },
  "Crepa Fresa y queso crema": { Estándar: 105 },
  "Waffle Típico": { Estándar: 105 },
  "Mollete sencillo": { Estándar: 55 },
  "Mollete con jamón": { Estándar: 70 },
  "Sincronizada Intensa": { Estándar: 88 },
  "Crepizza Carnes": { Estándar: 145 },
  "Pizza Secre": { Estándar: 138 },
};

const CATEGORIES: { name: string; products: string[] }[] = [
  {
    name: "Bebidas calientes",
    products: ["Americano", "Capuchino / Latte natural", "Moka Intenso", "Chocolate", "Té de la casa"],
  },
  {
    name: "Bebidas frías",
    products: [
      "Frappé gourmet",
      "Frappé tradicional",
      "Chamoyada",
      "Smoothie de mango",
      "Soda italiana",
      "Citrus",
    ],
  },
  {
    name: "Alimentos",
    products: [
      "Crepa Nutella",
      "Crepa INTENSA",
      "Crepa Fresa y queso crema",
      "Waffle Típico",
      "Mollete sencillo",
      "Mollete con jamón",
      "Sincronizada Intensa",
      "Crepizza Carnes",
      "Pizza Secre",
    ],
  },
];

type Item = [quantity: number, product: string, variant: string];
type Pay = [method: "Efectivo" | "Tarjeta" | "Transferencia", amount: number | null, ref: string];
type RawOrder = [
  folio: string,
  hora: string,
  cierre: string,
  canal: "Mostrador" | "Para llevar" | "Entrega",
  quien: string,
  estado: "Completada" | "Cancelada",
  items: Item[],
  pagos: Pay[],
  nota?: string,
];

const HOY: RawOrder[] = [
  ["A-0068", "14:52", "14:55", "Para llevar", "Karla", "Completada", [[1, "Frappé gourmet", "Grande"]], [["Efectivo", null, "Cajón 1"]]],
  ["A-0067", "14:46", "14:50", "Mostrador", "Diego", "Completada", [[1, "Capuchino / Latte natural", "Grande"], [1, "Crepa Nutella", "Estándar"]], [["Tarjeta", null, "terminal 4821 · aut. 093412"]]],
  ["A-0066", "14:38", "14:40", "Para llevar", "Sofía", "Completada", [[1, "Americano", "Chico"]], [["Efectivo", null, "Cajón 1"]]],
  ["A-0065", "14:29", "14:34", "Mostrador", "Karla", "Completada", [[2, "Capuchino / Latte natural", "Grande"], [1, "Waffle Típico", "Estándar"]], [["Tarjeta", null, "terminal 4821 · aut. 093404"]]],
  ["A-0064", "14:20", "14:23", "Mostrador", "Sofía", "Completada", [[1, "Americano", "Chico"], [1, "Mollete sencillo", "Estándar"]], [["Efectivo", null, "Cajón 1"]]],
  ["A-0063", "14:12", "14:15", "Para llevar", "Diego", "Cancelada", [[1, "Chamoyada", "Estándar"], [1, "Smoothie de mango", "Grande"]], [], "La clienta se retiró antes de preparar."],
  ["A-0062", "13:58", "14:04", "Mostrador", "Karla", "Completada", [[1, "Crepa INTENSA", "Estándar"], [1, "Frappé tradicional", "Grande"], [1, "Citrus", "Estándar"]], [["Tarjeta", null, "terminal 4821 · aut. 093398"]]],
  ["A-0061", "13:24", "13:31", "Entrega", "Karla", "Completada", [[2, "Capuchino / Latte natural", "Grande"], [3, "Americano", "Chico"], [2, "Frappé gourmet", "Grande"], [2, "Crepa Nutella", "Estándar"], [3, "Soda italiana", "Estándar"], [1, "Moka Intenso", "Grande"], [1, "Crepa INTENSA", "Estándar"], [2, "Mollete con jamón", "Estándar"], [1, "Sincronizada Intensa", "Estándar"], [1, "Frappé tradicional", "Chico"]], [["Transferencia", null, "BBVA 8842"]], "Oficina Torre Sur, piso 4. Preguntar por Lucía."],
  ["A-0060", "13:12", "13:14", "Para llevar", "Sofía", "Completada", [[1, "Mollete con jamón", "Estándar"]], [["Efectivo", null, "Cajón 1"]]],
  ["A-0059", "13:04", "13:06", "Mostrador", "Diego", "Completada", [[1, "Soda italiana", "Estándar"]], [["Efectivo", null, "Cajón 1"]]],
  ["A-0058", "12:52", "13:01", "Mostrador", "Diego", "Completada", [[1, "Crepizza Carnes", "Estándar"], [1, "Pizza Secre", "Estándar"], [2, "Soda italiana", "Estándar"], [1, "Chocolate", "Grande"]], [["Efectivo", 200, "Cajón 1"], ["Tarjeta", 233, "terminal 4821 · aut. 093377"]]],
  ["A-0057", "12:40", "12:44", "Mostrador", "Karla", "Completada", [[1, "Sincronizada Intensa", "Estándar"], [1, "Té de la casa", "Chico"]], [["Efectivo", null, "Cajón 1"]]],
  ["A-0056", "12:28", "12:30", "Para llevar", "Sofía", "Completada", [[1, "Frappé gourmet", "Chico"]], [["Efectivo", null, "Cajón 1"]]],
  ["A-0055", "12:16", "12:26", "Entrega", "Sofía", "Completada", [[2, "Frappé gourmet", "Chico"], [1, "Crepa Fresa y queso crema", "Estándar"]], [["Transferencia", null, "BBVA 8836"]]],
  ["A-0054", "12:04", "12:09", "Mostrador", "Diego", "Completada", [[1, "Waffle Típico", "Estándar"], [1, "Capuchino / Latte natural", "Chico"], [1, "Americano", "Grande"]], [["Tarjeta", null, "terminal 4821 · aut. 093341"]]],
  ["A-0053", "11:52", "11:54", "Para llevar", "Karla", "Completada", [[1, "Capuchino / Latte natural", "Chico"]], [["Efectivo", null, "Cajón 1"]]],
  ["A-0052", "11:44", "11:48", "Mostrador", "Karla", "Completada", [[1, "Moka Intenso", "Grande"], [1, "Crepa Nutella", "Estándar"]], [["Efectivo", null, "Cajón 1"]]],
  ["A-0051", "11:38", "11:47", "Entrega", "Sofía", "Completada", [[4, "Capuchino / Latte natural", "Grande"], [2, "Crepa Nutella", "Estándar"], [2, "Mollete con jamón", "Estándar"], [1, "Waffle Típico", "Estándar"], [4, "Soda italiana", "Estándar"]], [["Transferencia", null, "BBVA 8829"]], "Junta de condóminos. Entregar en recepción."],
  ["A-0050", "11:26", "11:28", "Para llevar", "Diego", "Completada", [[1, "Americano", "Grande"]], [["Efectivo", null, "Cajón 1"]]],
  ["A-0049", "11:12", "11:16", "Mostrador", "Karla", "Completada", [[1, "Chocolate", "Chico"], [1, "Mollete sencillo", "Estándar"]], [["Efectivo", null, "Cajón 1"]]],
  ["A-0048", "10:58", "11:00", "Para llevar", "Sofía", "Completada", [[1, "Frappé tradicional", "Chico"]], [["Tarjeta", null, "terminal 4821 · aut. 093298"]]],
  ["A-0047", "10:44", "10:49", "Mostrador", "Diego", "Completada", [[2, "Capuchino / Latte natural", "Grande"], [1, "Crepa Fresa y queso crema", "Estándar"]], [["Efectivo", null, "Cajón 1"]]],
  ["A-0046", "10:32", "10:33", "Para llevar", "Karla", "Cancelada", [[1, "Frappé gourmet", "Grande"]], [], "Se cobró por error en la A-0045."],
  ["A-0045", "10:28", "10:32", "Para llevar", "Karla", "Completada", [[1, "Frappé gourmet", "Grande"], [1, "Sincronizada Intensa", "Estándar"]], [["Tarjeta", null, "terminal 4821 · aut. 093255"]]],
  ["A-0044", "10:04", "10:06", "Mostrador", "Sofía", "Completada", [[1, "Té de la casa", "Chico"]], [["Efectivo", null, "Cajón 1"]]],
  ["A-0043", "09:38", "09:48", "Entrega", "Sofía", "Completada", [[3, "Americano", "Grande"], [3, "Mollete con jamón", "Estándar"], [2, "Té de la casa", "Grande"]], [["Transferencia", null, "BBVA 8814"]]],
  ["A-0042", "09:12", "09:16", "Mostrador", "Diego", "Completada", [[1, "Capuchino / Latte natural", "Chico"], [1, "Mollete con jamón", "Estándar"]], [["Efectivo", null, "Cajón 1"]]],
  ["A-0041", "08:44", "08:46", "Para llevar", "Karla", "Completada", [[2, "Americano", "Chico"]], [["Efectivo", null, "Cajón 1"]]],
  ["A-0040", "08:12", "08:19", "Mostrador", "Karla", "Completada", [[1, "Sincronizada Intensa", "Estándar"], [1, "Capuchino / Latte natural", "Grande"], [1, "Citrus", "Estándar"]], [["Efectivo", 150, "Cajón 1"], ["Tarjeta", 65, "terminal 4821 · aut. 093201"]]],
  ["A-0039", "07:38", "07:41", "Para llevar", "Diego", "Completada", [[1, "Americano", "Grande"], [1, "Mollete sencillo", "Estándar"]], [["Efectivo", null, "Cajón 1"]]],
];

const AYER: RawOrder[] = [
  ["A-0038", "14:44", "14:48", "Mostrador", "Sofía", "Completada", [[1, "Frappé gourmet", "Grande"], [1, "Crepa Nutella", "Estándar"]], [["Tarjeta", null, "terminal 4821 · aut. 093102"]]],
  ["A-0037", "14:32", "14:34", "Para llevar", "Karla", "Completada", [[2, "Frappé tradicional", "Chico"]], [["Efectivo", null, "Cajón 1"]]],
  ["A-0036", "14:18", "14:27", "Entrega", "Sofía", "Completada", [[2, "Crepa Nutella", "Estándar"], [2, "Soda italiana", "Estándar"], [1, "Crepa INTENSA", "Estándar"]], [["Transferencia", null, "BBVA 8791"]]],
  ["A-0035", "14:02", "14:06", "Mostrador", "Diego", "Completada", [[1, "Moka Intenso", "Chico"], [1, "Mollete sencillo", "Estándar"]], [["Efectivo", null, "Cajón 1"]]],
  ["A-0034", "13:48", "13:50", "Para llevar", "Sofía", "Completada", [[1, "Americano", "Chico"]], [["Efectivo", null, "Cajón 1"]]],
  ["A-0033", "13:30", "13:35", "Mostrador", "Karla", "Completada", [[1, "Capuchino / Latte natural", "Grande"], [1, "Waffle Típico", "Estándar"]], [["Efectivo", null, "Cajón 1"]]],
  ["A-0032", "13:14", "13:23", "Entrega", "Diego", "Completada", [[3, "Americano", "Grande"], [2, "Mollete con jamón", "Estándar"]], [["Transferencia", null, "BBVA 8776"]]],
  ["A-0031", "12:58", "13:04", "Mostrador", "Karla", "Completada", [[1, "Crepizza Carnes", "Estándar"], [1, "Chocolate", "Grande"]], [["Tarjeta", null, "terminal 4821 · aut. 093066"]]],
  ["A-0030", "12:40", "12:42", "Para llevar", "Karla", "Completada", [[1, "Frappé gourmet", "Chico"]], [["Efectivo", null, "Cajón 1"]]],
  ["A-0029", "12:26", "12:27", "Mostrador", "Diego", "Cancelada", [[1, "Sincronizada Intensa", "Estándar"]], [], "Se capturó en la caja equivocada."],
  ["A-0028", "12:12", "12:19", "Mostrador", "Sofía", "Completada", [[1, "Pizza Secre", "Estándar"], [2, "Soda italiana", "Estándar"], [1, "Chocolate", "Grande"]], [["Efectivo", null, "Cajón 1"]]],
  ["A-0027", "11:56", "12:07", "Entrega", "Karla", "Completada", [[3, "Capuchino / Latte natural", "Grande"], [2, "Crepa Fresa y queso crema", "Estándar"], [3, "Soda italiana", "Estándar"]], [["Transferencia", null, "BBVA 8768"]]],
  ["A-0026", "11:42", "11:44", "Para llevar", "Diego", "Completada", [[1, "Americano", "Grande"]], [["Efectivo", null, "Cajón 1"]]],
  ["A-0025", "11:28", "11:33", "Mostrador", "Karla", "Completada", [[1, "Crepa INTENSA", "Estándar"], [1, "Frappé gourmet", "Grande"]], [["Tarjeta", null, "terminal 4821 · aut. 093021"]]],
  ["A-0024", "11:10", "11:14", "Mostrador", "Sofía", "Completada", [[1, "Té de la casa", "Chico"], [1, "Mollete con jamón", "Estándar"]], [["Efectivo", null, "Cajón 1"]]],
  ["A-0023", "10:52", "10:54", "Para llevar", "Karla", "Completada", [[1, "Chamoyada", "Estándar"]], [["Efectivo", null, "Cajón 1"]]],
  ["A-0022", "10:38", "10:43", "Mostrador", "Diego", "Completada", [[2, "Capuchino / Latte natural", "Chico"], [1, "Crepa Nutella", "Estándar"]], [["Efectivo", null, "Cajón 1"]]],
  ["A-0021", "10:22", "10:36", "Entrega", "Sofía", "Completada", [[4, "Frappé gourmet", "Grande"], [2, "Waffle Típico", "Estándar"], [2, "Crepa Nutella", "Estándar"], [2, "Crepa INTENSA", "Estándar"]], [["Transferencia", null, "BBVA 8759"]], "Cumpleaños en la escuela. Entregar 10:45 en la reja."],
  ["A-0020", "10:04", "10:06", "Mostrador", "Karla", "Completada", [[1, "Moka Intenso", "Grande"]], [["Efectivo", null, "Cajón 1"]]],
  ["A-0019", "09:46", "09:47", "Para llevar", "Sofía", "Cancelada", [[1, "Smoothie de mango", "Grande"]], [], "No había mango."],
  ["A-0018", "09:32", "09:37", "Mostrador", "Diego", "Completada", [[1, "Capuchino / Latte natural", "Grande"], [1, "Sincronizada Intensa", "Estándar"]], [["Efectivo", null, "Cajón 1"]]],
  ["A-0017", "09:14", "09:19", "Mostrador", "Karla", "Completada", [[1, "Waffle Típico", "Estándar"], [1, "Chocolate", "Chico"]], [["Tarjeta", null, "terminal 4821 · aut. 092988"]]],
  ["A-0016", "08:52", "09:04", "Entrega", "Diego", "Completada", [[2, "Crepizza Carnes", "Estándar"], [1, "Pizza Secre", "Estándar"], [2, "Soda italiana", "Estándar"], [2, "Americano", "Grande"]], [["Transferencia", null, "BBVA 8744"]]],
  ["A-0015", "08:34", "08:36", "Para llevar", "Karla", "Completada", [[2, "Americano", "Chico"]], [["Efectivo", null, "Cajón 1"]]],
  ["A-0014", "08:12", "08:17", "Mostrador", "Sofía", "Completada", [[1, "Sincronizada Intensa", "Estándar"], [1, "Capuchino / Latte natural", "Grande"]], [["Efectivo", null, "Cajón 1"]]],
  ["A-0013", "07:46", "07:50", "Mostrador", "Diego", "Completada", [[1, "Mollete con jamón", "Estándar"], [1, "Americano", "Grande"]], [["Efectivo", null, "Cajón 1"]]],
  ["A-0012", "07:20", "07:24", "Para llevar", "Karla", "Completada", [[1, "Capuchino / Latte natural", "Chico"], [1, "Mollete sencillo", "Estándar"]], [["Efectivo", null, "Cajón 1"]]],
];

const CHANNEL: Record<RawOrder[3], string> = {
  Mostrador: "dine_in",
  "Para llevar": "takeaway",
  Entrega: "delivery",
};

const PAY: Record<Pay[0], string> = {
  Efectivo: "cash",
  Tarjeta: "card",
  Transferencia: "transfer",
};

type StaffMap = Record<string, string>;
type VariantMap = Record<string, { id: string; price: number }>;

function todayInShop(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: SHOP_TIMEZONE }).format(new Date());
}

function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function mulberry32(seed: number) {
  return function rand() {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(rand: () => number, list: T[]): T {
  return list[Math.floor(rand() * list.length)];
}

function pad(n: number) {
  return String(n).padStart(2, "0");
}

function clock(rand: () => number, startHour: number, endHour: number) {
  const minutes = startHour * 60 + Math.floor(rand() * ((endHour - startHour) * 60));
  const close = minutes + 3 + Math.floor(rand() * 10);
  return {
    hora: `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`,
    cierre: `${pad(Math.floor(close / 60))}:${pad(close % 60)}`,
  };
}

async function seed() {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const staff: StaffMap = {};
    for (const person of [
      { name: "Karla", email: "karla@intensocafe.mx", role: "admin" },
      { name: "Diego", email: "diego@intensocafe.mx", role: "cashier" },
      { name: "Sofía", email: "sofia@intensocafe.mx", role: "cashier" },
    ]) {
      const result = await client.query(
        `INSERT INTO staff_users (full_name, email, role)
         VALUES ($1, $2, $3)
         RETURNING id`,
        [person.name, person.email, person.role],
      );
      staff[person.name] = String(result.rows[0].id);
    }

    const variants: VariantMap = {};
    for (const [index, category] of CATEGORIES.entries()) {
      const cat = await client.query(
        `INSERT INTO categories (name, display_order) VALUES ($1, $2) RETURNING id`,
        [category.name, index],
      );
      const categoryId = cat.rows[0].id;
      for (const productName of category.products) {
        const product = await client.query(
          `INSERT INTO products (category_id, name) VALUES ($1, $2) RETURNING id`,
          [categoryId, productName],
        );
        const productId = product.rows[0].id;
        const variantEntries = Object.entries(PRODUCTS[productName]);
        for (const [variantName, price] of variantEntries) {
          const isDefault = variantName === "Estándar" || variantName === "Chico";
          const variant = await client.query(
            `INSERT INTO product_variants (product_id, name, current_price, is_default)
             VALUES ($1, $2, $3, $4)
             RETURNING id`,
            [productId, variantName, price, isDefault],
          );
          variants[`${productName}::${variantName}`] = {
            id: String(variant.rows[0].id),
            price,
          };
        }
      }
    }

    const today = todayInShop();
    const yesterday = addDays(today, -1);

    for (const raw of HOY) {
      await insertRawOrder(client, raw, today, staff, variants);
    }
    for (const raw of AYER) {
      await insertRawOrder(client, raw, yesterday, staff, variants);
    }

    const catalog = Object.entries(PRODUCTS).flatMap(([product, vars]) =>
      Object.entries(vars).map(([variant, price]) => ({ product, variant, price })),
    );
    const staffNames = Object.keys(staff);
    const channels: RawOrder[3][] = ["Mostrador", "Para llevar", "Entrega"];
    const rand = mulberry32(26_08_2026);

    for (let offset = 2; offset <= 29; offset += 1) {
      const date = addDays(today, -offset);
      const weekday = new Date(`${date}T12:00:00Z`).getUTCDay();
      const count = weekday === 0 ? 14 + Math.floor(rand() * 6) : 20 + Math.floor(rand() * 8);
      const compact = date.replaceAll("-", "").slice(4);
      for (let i = 0; i < count; i += 1) {
        const { hora, cierre } = clock(rand, 7, 15);
        const cancelled = rand() < 0.05;
        const itemCount = 1 + Math.floor(rand() * (rand() < 0.15 ? 5 : 3));
        const items: Item[] = [];
        for (let n = 0; n < itemCount; n += 1) {
          const choice = pick(rand, catalog);
          items.push([1 + Math.floor(rand() * 2), choice.product, choice.variant]);
        }
        const quien = pick(rand, staffNames);
        const canal = pick(rand, channels);
        const folio = `A-${compact}-${pad(i + 1)}`;
        if (cancelled) {
          await insertRawOrder(
            client,
            [folio, hora, cierre, canal, quien, "Cancelada", items, [], "Cancelada en caja."],
            date,
            staff,
            variants,
          );
          continue;
        }
        const methodRoll = rand();
        const pagos: Pay[] =
          methodRoll < 0.08
            ? [
                ["Efectivo", 100, "Cajón 1"],
                ["Tarjeta", null, `terminal 4821 · aut. ${100000 + Math.floor(rand() * 899999)}`],
              ]
            : methodRoll < 0.18
              ? [["Transferencia", null, `BBVA ${8000 + Math.floor(rand() * 900)}`]]
              : methodRoll < 0.45
                ? [["Tarjeta", null, `terminal 4821 · aut. ${100000 + Math.floor(rand() * 899999)}`]]
                : [["Efectivo", null, "Cajón 1"]];
        await insertRawOrder(
          client,
          [folio, hora, cierre, canal, quien, "Completada", items, pagos],
          date,
          staff,
          variants,
        );
      }
    }

    await client.query("COMMIT");
    const count = await pool.query("SELECT count(*)::int AS n FROM orders");
    console.log(`Seed listo: ${count.rows[0].n} órdenes en coffeeshop_dev`);
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}

async function insertRawOrder(
  client: { query: typeof pool.query },
  raw: RawOrder,
  date: string,
  staff: StaffMap,
  variants: VariantMap,
) {
  const [folio, hora, cierre, canal, quien, estado, items, pagos, nota] = raw;
  const staffId = staff[quien];
  if (!staffId) throw new Error(`Staff desconocido: ${quien}`);

  const priced = items.map(([quantity, product, variant]) => {
    const found = variants[`${product}::${variant}`];
    if (!found) throw new Error(`Variante desconocida: ${product} ${variant}`);
    return { quantity, product, variant, ...found };
  });
  const total = priced.reduce((sum, item) => sum + item.quantity * item.price, 0);

  const status = estado === "Completada" ? "completed" : "cancelled";
  const order = await client.query(
    `INSERT INTO orders (
       order_number, created_by_user_id, status, channel,
       ordered_at, closed_at, subtotal, total, notes
     ) VALUES (
       $1, $2, $3, $4,
       ($5::timestamp AT TIME ZONE $6),
       ($7::timestamp AT TIME ZONE $6),
       $8, $8, $9
     )
     RETURNING id`,
    [
      folio,
      staffId,
      status,
      CHANNEL[canal],
      `${date} ${hora}:00`,
      SHOP_TIMEZONE,
      `${date} ${cierre}:00`,
      total,
      nota ?? null,
    ],
  );
  const orderId = order.rows[0].id;

  for (const item of priced) {
    await client.query(
      `INSERT INTO order_items (
         order_id, product_variant_id, quantity, unit_price,
         product_name_snapshot, variant_name_snapshot
       ) VALUES ($1, $2, $3, $4, $5, $6)`,
      [orderId, item.id, item.quantity, item.price, item.product, item.variant],
    );
  }

  if (status !== "completed" || pagos.length === 0) return;

  const explicitSum = pagos.reduce((sum, pay) => sum + (pay[1] ?? 0), 0);
  const missing = pagos.filter((pay) => pay[1] == null);
  const remainder = total - explicitSum;
  const resolvedPays =
    remainder <= 0 && missing.length > 0
      ? ([["Efectivo", total, "Cajón 1"]] as Pay[])
      : pagos;

  for (const [method, amount, ref] of resolvedPays) {
    const resolved = amount ?? (missing.length === 1 ? remainder : total);
    if (resolved <= 0) continue;
    await client.query(
      `INSERT INTO payments (
         order_id, method, amount, status, paid_at,
         external_reference, recorded_by_user_id
       ) VALUES (
         $1, $2, $3, 'completed',
         ($4::timestamp AT TIME ZONE $5),
         $6, $7
       )`,
      [orderId, PAY[method], resolved, `${date} ${cierre}:00`, SHOP_TIMEZONE, ref, staffId],
    );
  }
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
