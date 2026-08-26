export type Staff = {
  id: string;
  fullName: string;
  email: string;
  role: "admin" | "cashier" | "barista";
};

export type OrderItem = {
  quantity: number;
  productName: string;
  variantName: string;
  unitPrice: number;
  lineTotal: number;
};

export type Payment = {
  method: "cash" | "card" | "transfer" | "other";
  amount: number;
  status: string;
  externalReference: string | null;
};

export type Order = {
  id: string;
  orderNumber: string;
  channel: "dine_in" | "takeaway" | "delivery";
  status: "open" | "completed" | "cancelled";
  orderedAt: string;
  closedAt: string | null;
  localDate: string;
  total: number;
  notes: string | null;
  createdBy: { id: string; fullName: string };
  items: OrderItem[];
  payments: Payment[];
};

export type OrdersResponse = {
  totalInRange: number;
  orders: Order[];
};

export type SalesSummary = {
  from: string;
  to: string;
  previousFrom: string;
  previousTo: string;
  revenue: number;
  ordersCount: number;
  completedCount: number;
  cancelledCount: number;
  averageTicket: number;
  previousRevenue: number;
  deltaPct: number | null;
  topProducts: { name: string; units: number }[];
};

export type RangeId = "Hoy" | "Ayer" | "7 días" | "30 días";

async function getJson<T>(path: string): Promise<T> {
  const response = await fetch(path);
  if (!response.ok) {
    throw new Error(`Error ${response.status} al pedir ${path}`);
  }
  return response.json() as Promise<T>;
}

export function fetchMe() {
  return getJson<Staff>("/api/me");
}

export function fetchOrders(params: {
  from: string;
  to: string;
  channel?: string;
  status?: string;
  q?: string;
}) {
  const query = new URLSearchParams({ from: params.from, to: params.to });
  if (params.channel) query.set("channel", params.channel);
  if (params.status) query.set("status", params.status);
  if (params.q) query.set("q", params.q);
  return getJson<OrdersResponse>(`/api/orders?${query}`);
}

export function fetchSummary(from: string, to: string) {
  const query = new URLSearchParams({ from, to });
  return getJson<SalesSummary>(`/api/sales/summary?${query}`);
}
