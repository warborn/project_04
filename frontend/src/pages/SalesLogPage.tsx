import { useEffect, useMemo, useState } from "react";
import {
  fetchMe,
  fetchOrders,
  fetchSummary,
  type Order,
  type RangeId,
  type SalesSummary,
  type Staff,
} from "../api/client";
import { addDays, formatDayHeading, formatRangeTitle, formatTime, money, todayISO } from "../lib/format";

const RANGES: RangeId[] = ["Hoy", "Ayer", "7 días", "30 días"];
const CHANNELS = [
  { id: "dine_in", label: "Mostrador" },
  { id: "takeaway", label: "Para llevar" },
  { id: "delivery", label: "Entrega" },
] as const;
const STATUSES = [
  { id: "completed", label: "Completada" },
  { id: "cancelled", label: "Cancelada" },
] as const;

function rangeBounds(id: RangeId) {
  const today = todayISO();
  if (id === "Hoy") return { from: today, to: today };
  if (id === "Ayer") {
    const yesterday = addDays(today, -1);
    return { from: yesterday, to: yesterday };
  }
  if (id === "7 días") return { from: addDays(today, -6), to: today };
  return { from: addDays(today, -29), to: today };
}

function compareLabel(id: RangeId) {
  if (id === "Hoy") return "ayer";
  if (id === "Ayer") return "antier";
  if (id === "7 días") return "semana anterior";
  return "periodo anterior";
}

function channelLabel(channel: Order["channel"]) {
  return CHANNELS.find((c) => c.id === channel)?.label ?? channel;
}

function statusLabel(status: Order["status"]) {
  if (status === "completed") return "Completada";
  if (status === "cancelled") return "Cancelada";
  return "Abierta";
}

function paymentLabel(order: Order) {
  if (order.payments.length === 0) return "—";
  if (order.payments.length > 1) return "Efec.+Tarj.";
  const map: Record<string, string> = {
    cash: "Efectivo",
    card: "Tarjeta",
    transfer: "Transfer.",
    other: "Otro",
  };
  return map[order.payments[0].method] ?? order.payments[0].method;
}

function paymentFull(method: string) {
  const map: Record<string, string> = {
    cash: "Efectivo",
    card: "Tarjeta",
    transfer: "Transferencia",
    other: "Otro",
  };
  return map[method] ?? method;
}

function itemLabel(item: Order["items"][number]) {
  const qty = item.quantity > 1 ? `${item.quantity}× ` : "";
  const variant = item.variantName !== "Estándar" ? ` ${item.variantName}` : "";
  return `${qty}${item.productName}${variant}`;
}

function initials(name: string) {
  return name.trim().charAt(0).toUpperCase() || "?";
}

export function SalesLogPage() {
  const [rango, setRango] = useState<RangeId>("Hoy");
  const [busqueda, setBusqueda] = useState("");
  const [canal, setCanal] = useState<string | null>(null);
  const [estado, setEstado] = useState<string | null>(null);
  const [abierta, setAbierta] = useState<string | null>(null);
  const [seleccionada, setSeleccionada] = useState<string | null>(null);
  const [staff, setStaff] = useState<Staff | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [totalInRange, setTotalInRange] = useState(0);
  const [summary, setSummary] = useState<SalesSummary | null>(null);
  const [error, setError] = useState<string | null>(null);

  const bounds = rangeBounds(rango);
  const hayFiltros = Boolean(busqueda.trim() || canal || estado);

  useEffect(() => {
    fetchMe()
      .then(setStaff)
      .catch((err: Error) => setError(err.message));
  }, []);

  useEffect(() => {
    const q = busqueda.trim();
    const timer = window.setTimeout(() => {
      Promise.all([
        fetchOrders({
          from: bounds.from,
          to: bounds.to,
          channel: canal ?? undefined,
          status: estado ?? undefined,
          q: q || undefined,
        }),
        fetchSummary(bounds.from, bounds.to),
      ])
        .then(([list, stats]) => {
          setOrders(list.orders);
          setTotalInRange(list.totalInRange);
          setSummary(stats);
          setError(null);
        })
        .catch((err: Error) => setError(err.message));
    }, 120);
    return () => window.clearTimeout(timer);
  }, [bounds.from, bounds.to, canal, estado, busqueda]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setAbierta(null);
        setSeleccionada(null);
        return;
      }
      if (event.key === "Enter") {
        if (!seleccionada) return;
        event.preventDefault();
        setAbierta((current) => (current === seleccionada ? null : seleccionada));
        return;
      }
      if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
      event.preventDefault();
      if (orders.length === 0) return;
      const folios = orders.map((order) => order.orderNumber);
      const current = folios.indexOf(seleccionada ?? "");
      const next =
        event.key === "ArrowDown"
          ? current < 0
            ? 0
            : Math.min(current + 1, folios.length - 1)
          : current < 0
            ? 0
            : Math.max(current - 1, 0);
      const folio = folios[next];
      setSeleccionada(folio);
      setAbierta((open) => (open ? folio : open));
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [orders, seleccionada]);

  const dayTotals = useMemo(() => {
    const totals: Record<string, number> = {};
    for (const order of orders) {
      if (order.status === "cancelled") continue;
      totals[order.localDate] = (totals[order.localDate] ?? 0) + order.total;
    }
    return totals;
  }, [orders]);

  const visibleSum = orders
    .filter((order) => order.status !== "cancelled")
    .reduce((sum, order) => sum + order.total, 0);

  const multiDay = bounds.from !== bounds.to;
  const maxTop = Math.max(1, ...(summary?.topProducts.map((p) => p.units) ?? [1]));
  const up = (summary?.deltaPct ?? 0) >= 0;

  function changeRange(id: RangeId) {
    setRango(id);
    setAbierta(null);
    setSeleccionada(null);
  }

  function toggle(field: "canal" | "estado", value: string) {
    const current = field === "canal" ? canal : estado;
    const next = current === value ? null : value;
    if (field === "canal") setCanal(next);
    else setEstado(next);
    setAbierta(null);
    setSeleccionada(null);
  }

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-cream">
        <header className="flex shrink-0 items-center gap-4 border-b border-ink/10 bg-sand px-[22px] py-[14px]">
          <img src="/logo.png" alt="Intenso Café" className="h-7 w-auto" />
          <span className="h-[22px] w-px bg-ink/15" />
          <span className="text-[13px] font-bold text-ink">Ventas</span>
          <div className="ml-auto flex items-center gap-1.5">
            {RANGES.map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => changeRange(id)}
                className={
                  id === rango
                    ? "shrink-0 rounded-lg border border-ink bg-ink px-[13px] py-[7px] text-[11.5px] font-semibold whitespace-nowrap text-sand"
                    : "shrink-0 rounded-lg border border-ink/15 bg-transparent px-[13px] py-[7px] text-[11.5px] font-semibold whitespace-nowrap text-ink/70"
                }
              >
                {id}
              </button>
            ))}
          </div>
          <span className="h-[22px] w-px bg-ink/15" />
          <span className="flex items-center gap-2">
            <span className="flex h-[26px] w-[26px] items-center justify-center rounded-full bg-clay text-[11px] font-bold text-white">
              {staff ? initials(staff.fullName) : "K"}
            </span>
            <span className="text-[11.5px] font-semibold text-ink">
              {staff ? `${staff.fullName} · ${staff.role}` : "Karla · admin"}
            </span>
          </span>
        </header>

        <div className="flex min-h-0 flex-1">
          <main className="flex min-w-0 flex-1 flex-col px-5 py-3.5 pb-3">
            <div className="mb-[11px] flex items-baseline gap-2.5">
              <h2 className="font-display m-0 text-[20px] font-extrabold text-ink">Bitácora de órdenes</h2>
              <span className="whitespace-nowrap text-xs text-ink/60">{formatRangeTitle(bounds.from, bounds.to)}</span>
            </div>

            <div className="mb-[11px] flex items-center gap-[7px]">
              <div className="relative w-44 shrink-0">
                <svg
                  width="13"
                  height="13"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="rgba(43,33,27,.45)"
                  strokeWidth="2.2"
                  className="pointer-events-none absolute top-[9px] left-2.5"
                >
                  <circle cx="11" cy="11" r="7" />
                  <path d="M16.5 16.5L21 21" />
                </svg>
                <input
                  className="w-full rounded-lg border border-ink/15 bg-cream py-2 pr-2.5 pl-[29px] text-[11.5px] font-medium text-ink placeholder:text-ink/45 focus:border-clay focus:outline-none"
                  value={busqueda}
                  onChange={(event) => {
                    setBusqueda(event.target.value);
                    setAbierta(null);
                    setSeleccionada(null);
                  }}
                  placeholder="Folio o artículo"
                />
              </div>
              {CHANNELS.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => toggle("canal", option.id)}
                  className={chipClass(canal === option.id)}
                >
                  {option.label}
                </button>
              ))}
              <span className="h-5 w-px shrink-0 bg-ink/15" />
              {STATUSES.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => toggle("estado", option.id)}
                  className={chipClass(estado === option.id)}
                >
                  {option.label}
                </button>
              ))}
              {hayFiltros ? (
                <button
                  type="button"
                  onClick={() => {
                    setBusqueda("");
                    setCanal(null);
                    setEstado(null);
                    setAbierta(null);
                    setSeleccionada(null);
                  }}
                  className="ml-auto shrink-0 cursor-pointer border-0 bg-transparent px-0.5 py-1.5 text-[11px] font-semibold whitespace-nowrap text-clay underline"
                >
                  Limpiar
                </button>
              ) : null}
            </div>

            <div className="flex items-center border-b border-ink/15 px-2.5 pb-2 text-[9.5px] font-bold tracking-[0.1em] text-ink/60 uppercase">
              <span className="w-[68px] shrink-0">Folio</span>
              <span className="w-[46px] shrink-0">Hora</span>
              <span className="min-w-0 flex-1">Artículos</span>
              <span className="w-[72px] shrink-0">Canal</span>
              <span className="w-[62px] shrink-0">Registró</span>
              <span className="w-[74px] shrink-0">Método</span>
              <span className="w-[72px] shrink-0 text-right">Total</span>
              <span className="w-[76px] shrink-0 text-right">Estado</span>
            </div>

            <div className="sc min-h-0 flex-1 overflow-x-hidden overflow-y-auto">
              {error ? (
                <div className="px-2.5 py-11 text-center text-[13px] font-semibold text-clay">{error}</div>
              ) : null}
              {orders.map((order, index) => {
                const cancelled = order.status === "cancelled";
                const expanded = abierta === order.orderNumber;
                const active = seleccionada === order.orderNumber;
                const prev = orders[index - 1];
                const newDay = multiDay && order.localDate !== prev?.localDate;
                const remaining = order.items.length - 3;
                const summaryText = (expanded ? order.items : order.items.slice(0, 3))
                  .map(itemLabel)
                  .join(" · ");
                return (
                  <div key={order.id}>
                    {newDay ? (
                      <div className="sticky top-0 z-10 flex items-center gap-2.5 bg-cream px-2.5 pt-3 pb-[7px]">
                        <span className="font-bold text-[9.5px] tracking-[0.12em] whitespace-nowrap text-copper uppercase">
                          {formatDayHeading(order.localDate)}
                        </span>
                        <span className="h-px flex-1 bg-ink/15" />
                        <span className="font-mono text-[10px] font-bold whitespace-nowrap text-ink/60">
                          {money(dayTotals[order.localDate] ?? 0)}
                        </span>
                      </div>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => {
                        setSeleccionada(order.orderNumber);
                        setAbierta((current) => (current === order.orderNumber ? null : order.orderNumber));
                      }}
                      className={`flex h-[53px] w-full cursor-pointer items-center border-0 border-b border-ink/[0.07] text-left ${
                        active
                          ? "border-l-[3px] border-l-clay bg-[#F0E4D2] py-0 pr-2.5 pl-[7px]"
                          : `px-2.5 ${index % 2 ? "bg-sand/55" : "bg-transparent"}`
                      }`}
                    >
                      <span className="w-[68px] shrink-0 font-mono text-xs font-bold text-ink">
                        {order.orderNumber}
                      </span>
                      <span className="w-[46px] shrink-0 font-mono text-xs text-ink/60">
                        {formatTime(order.orderedAt)}
                      </span>
                      <span className="flex min-w-0 flex-1 items-center gap-[7px] pr-3">
                        <svg
                          width="12"
                          height="12"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.6"
                          className={`shrink-0 transition-transform duration-150 ${expanded ? "rotate-90" : ""} ${
                            active ? "text-clay" : "text-ink/35"
                          }`}
                        >
                          <path d="M9 6l6 6-6 6" />
                        </svg>
                        <span
                          className={`min-w-0 flex-auto overflow-hidden text-[12.5px] font-medium text-ellipsis whitespace-nowrap ${
                            cancelled ? "text-ink/60" : "text-ink"
                          }`}
                        >
                          {summaryText}
                        </span>
                        {remaining > 0 && !expanded ? (
                          <span className="shrink-0 rounded-[5px] bg-clay/10 px-1.5 py-0.5 text-[10px] font-bold text-clay">
                            +{remaining}
                          </span>
                        ) : null}
                      </span>
                      <span className="w-[72px] shrink-0">
                        <ChannelPill channel={order.channel} />
                      </span>
                      <span className="w-[62px] shrink-0 text-xs font-medium text-ink/60">
                        {order.createdBy.fullName}
                      </span>
                      <span className="w-[74px] shrink-0 text-[11px] text-ink/60">{paymentLabel(order)}</span>
                      <span
                        className={`w-[72px] shrink-0 text-right font-mono text-[12.5px] font-bold whitespace-nowrap ${
                          cancelled ? "text-ink/50 line-through" : "text-ink"
                        }`}
                      >
                        {money(order.total)}
                      </span>
                      <span className="w-[76px] shrink-0 text-right">
                        <StatusPill status={order.status} />
                      </span>
                    </button>
                    {expanded ? (
                      <div className="border-b border-ink/15 border-l-[3px] border-l-clay bg-sand px-[18px] py-[13px] pr-[18px] pb-[15px] pl-[17px]">
                        <div className="mb-[9px] flex items-baseline justify-between gap-3.5">
                          <span className="font-bold text-[9.5px] tracking-[0.12em] whitespace-nowrap text-copper uppercase">
                            Artículos · {order.items.length} líneas ·{" "}
                            {order.items.reduce((sum, item) => sum + item.quantity, 0)} piezas
                          </span>
                          <span className="text-[11px] whitespace-nowrap text-ink/65">
                            Registró {order.createdBy.fullName}
                            {order.closedAt ? ` · cerrada ${formatTime(order.closedAt)}` : ""}
                          </span>
                        </div>
                        <div className={order.items.length > 4 ? "columns-2 gap-[30px]" : ""}>
                          {order.items.map((item, itemIndex) => (
                            <div
                              key={`${itemIndex}-${item.productName}-${item.variantName}`}
                              className="flex break-inside-avoid items-baseline gap-2.5 border-b border-dotted border-ink/20 py-[7px]"
                            >
                              <span className="w-[22px] shrink-0 font-mono text-[11.5px] font-bold text-clay">
                                {item.quantity}×
                              </span>
                              <span className="min-w-0 flex-1 overflow-hidden text-[12.5px] font-medium text-ellipsis whitespace-nowrap text-ink">
                                {item.productName}
                              </span>
                              <span className="shrink-0 text-[10.5px] text-ink/60">{item.variantName}</span>
                              <span className="w-11 shrink-0 text-right font-mono text-[10.5px] text-ink/60">
                                {money(item.unitPrice)}
                              </span>
                              <span className="w-[52px] shrink-0 text-right font-mono text-[11.5px] font-bold text-ink">
                                {money(item.lineTotal)}
                              </span>
                            </div>
                          ))}
                        </div>
                        <div className="mt-3 flex items-end justify-between gap-4 border-t border-ink/20 pt-[11px]">
                          <div className="min-w-0">
                            {order.payments.map((payment) => (
                              <div key={`${payment.method}-${payment.externalReference}`} className="mb-0.5 text-[11.5px] text-ink/70">
                                <strong className="font-semibold text-ink">{paymentFull(payment.method)}</strong>{" "}
                                {money(payment.amount)}
                                {payment.externalReference ? ` · ${payment.externalReference}` : ""}
                              </div>
                            ))}
                            {order.payments.length === 0 ? (
                              <div className="text-[11.5px] text-clay">Sin pago registrado</div>
                            ) : null}
                          </div>
                          <span className="flex shrink-0 items-baseline gap-2.5">
                            <span className="text-xs font-semibold text-ink">Total</span>
                            <span
                              className={`font-mono text-[17px] font-bold ${
                                cancelled ? "text-ink/50 line-through" : "text-ink"
                              }`}
                            >
                              {money(order.total)}
                            </span>
                          </span>
                        </div>
                        {order.notes ? (
                          <div className="mt-2.5 rounded-[9px] bg-[#F0E4D2] px-[11px] py-[9px] text-[11px] leading-normal text-ink/70">
                            {order.notes}
                          </div>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                );
              })}
              {!error && orders.length === 0 ? (
                <div className="px-2.5 py-11 text-center">
                  <div className="mb-1.5 text-[13px] font-semibold text-ink">Ninguna orden coincide</div>
                  <div className="text-[11.5px] text-ink/60">
                    {hayFiltros
                      ? "Prueba quitar un filtro o buscar otro término."
                      : "No hay órdenes en este rango."}
                  </div>
                </div>
              ) : null}
            </div>

            <div className="flex items-center justify-between gap-3 border-t border-ink/15 pt-[11px]">
              <span className="text-[11.5px] text-ink/60">
                {hayFiltros
                  ? `Mostrando ${orders.length} de ${totalInRange} órdenes`
                  : `${orders.length} órdenes`}
              </span>
              <span className="text-[11.5px] text-ink/60">Suma de lo mostrado · {money(visibleSum)}</span>
            </div>
          </main>

          <aside className="sc w-[268px] shrink-0 overflow-x-hidden overflow-y-auto border-l border-ink/10 bg-sand px-[17px] py-[15px]">
            <div className="flex flex-col gap-3.5">
              <div>
                <div className="mb-1.5 text-[9.5px] font-bold tracking-[0.12em] text-copper uppercase">Ingresos</div>
                <div className="flex flex-wrap items-end gap-2">
                  <span className="font-display text-[34px] leading-[0.95] font-extrabold tracking-[-0.02em] text-ink">
                    {money(summary?.revenue ?? 0)}
                  </span>
                  {summary?.deltaPct != null ? (
                    <span
                      className={`mb-1 inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-bold whitespace-nowrap ${
                        up ? "bg-dine/15 text-[#2C6E45]" : "bg-clay/10 text-clay"
                      }`}
                    >
                      {up ? "+" : "−"}
                      {Math.abs(summary.deltaPct)}% vs. {compareLabel(rango)}
                    </span>
                  ) : null}
                </div>
                <div className="mt-1.5 text-[11px] text-ink/60">
                  {bounds.from === bounds.to
                    ? "Suma de las órdenes completadas"
                    : "Agregado del periodo"}
                </div>
              </div>
              <div className="flex gap-2.5">
                <div className="flex-1 rounded-[11px] border border-ink/[0.09] bg-cream px-3 py-[11px]">
                  <div className="mb-1.5 text-[10.5px] font-semibold text-ink/65">Órdenes</div>
                  <div className="text-[19px] leading-none font-bold text-ink">
                    {(summary?.ordersCount ?? 0).toLocaleString("es-MX")}
                  </div>
                  {summary && summary.cancelledCount > 0 ? (
                    <div className="mt-1.5 text-[10px] font-medium text-copper">
                      {summary.cancelledCount} {summary.cancelledCount === 1 ? "cancelada" : "canceladas"}
                    </div>
                  ) : null}
                </div>
                <div className="flex-1 rounded-[11px] border border-ink/[0.09] bg-cream px-3 py-[11px]">
                  <div className="mb-1.5 text-[10.5px] font-semibold text-ink/65">Ticket prom.</div>
                  <div className="text-[19px] leading-none font-bold text-ink">
                    {money(summary?.averageTicket ?? 0)}
                  </div>
                  <div className="mt-1.5 text-[10px] font-medium text-ink/60">sobre completadas</div>
                </div>
              </div>
              <div className="border-t border-ink/10 pt-[13px]">
                <div className="mb-[11px] text-[9.5px] font-bold tracking-[0.12em] text-copper uppercase">
                  Más vendidos · piezas
                </div>
                {(summary?.topProducts ?? []).map((product, index) => {
                  const activeSearch = busqueda.trim().toLowerCase() === product.name.toLowerCase();
                  return (
                    <button
                      key={product.name}
                      type="button"
                      onClick={() => {
                        setBusqueda(activeSearch ? "" : product.name);
                        setAbierta(null);
                        setSeleccionada(null);
                      }}
                      className={`-mx-1 mb-2.5 flex w-[calc(100%+8px)] items-center gap-2.5 rounded-[7px] border-0 px-1 py-[3px] text-left ${
                        activeSearch ? "bg-clay/10" : "bg-transparent"
                      }`}
                    >
                      <span className="w-5 shrink-0 font-mono text-[11px] font-bold text-ink/50">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="mb-1.5 overflow-hidden text-xs font-semibold text-ellipsis whitespace-nowrap text-ink">
                          {product.name}
                        </div>
                        <div className="h-1 rounded-sm bg-[#E9DDC9]">
                          <div
                            className="h-full rounded-sm"
                            style={{
                              width: `${Math.round((product.units / maxTop) * 100)}%`,
                              background: index === 0 ? "#8A3324" : `rgba(138,51,36,${(0.62 - index * 0.09).toFixed(2)})`,
                            }}
                          />
                        </div>
                      </div>
                      <span className="shrink-0 font-mono text-xs font-bold text-clay">{product.units}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </aside>
        </div>
    </div>
  );
}

function chipClass(on: boolean) {
  return on
    ? "shrink-0 cursor-pointer rounded-lg border border-clay bg-clay px-[11px] py-[7px] text-[11px] font-semibold whitespace-nowrap text-white"
    : "shrink-0 cursor-pointer rounded-lg border border-ink/15 bg-transparent px-[11px] py-[7px] text-[11px] font-semibold whitespace-nowrap text-ink/70";
}

function ChannelPill({ channel }: { channel: Order["channel"] }) {
  const styles: Record<Order["channel"], string> = {
    dine_in: "text-dine bg-dine/10",
    takeaway: "text-takeaway bg-takeaway/12",
    delivery: "text-delivery bg-delivery/12",
  };
  return (
    <span className={`inline-block rounded-md px-1.5 py-[3px] text-[10px] font-bold whitespace-nowrap ${styles[channel]}`}>
      {channelLabel(channel)}
    </span>
  );
}

function StatusPill({ status }: { status: Order["status"] }) {
  const cancelled = status === "cancelled";
  return (
    <span
      className={`inline-block rounded-md px-[7px] py-[3px] text-[9.5px] font-bold whitespace-nowrap ${
        cancelled ? "bg-clay/10 text-clay" : "bg-ink/[0.07] text-ink/60"
      }`}
    >
      {statusLabel(status)}
    </span>
  );
}
