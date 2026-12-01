"use client";

import { useCallback, useEffect, useState } from "react";
import { fetchJson } from "@/lib/api-client";
import { useAuth } from "@/modules/auth/AuthProvider";
import { formatPrice } from "@/lib/format";
import type { AdminOrderAction, AdminOrderDto, AdminOrderFilter } from "@/modules/orders/orders.admin";

const TABS: { filter: AdminOrderFilter; label: string }[] = [
  { filter: "ALL", label: "All" },
  { filter: "WAITING_REVIEW", label: "Waiting Dekont Review" },
  { filter: "PENDING", label: "Pending" },
  { filter: "SHIPPED", label: "Shipped" },
];

const PAYMENT_BADGE: Record<AdminOrderDto["paymentStatus"], string> = {
  PENDING_COD: "bg-neutral-200 text-neutral-800",
  WAITING_REVIEW: "bg-amber-100 text-amber-800",
  PAID: "bg-emerald-100 text-emerald-800",
  REJECTED: "bg-red-100 text-red-800",
};

const STATUS_BADGE: Record<AdminOrderDto["orderStatus"], string> = {
  PENDING: "bg-neutral-200 text-neutral-800",
  CONFIRMED: "bg-blue-100 text-blue-800",
  SHIPPED: "bg-indigo-100 text-indigo-800",
  DELIVERED: "bg-emerald-100 text-emerald-800",
  CANCELLED: "bg-red-100 text-red-800",
};

function isPdf(url: string): boolean {
  const withoutQuery = url.split("?")[0] ?? "";
  return withoutQuery.split("#")[0]?.toLowerCase().endsWith(".pdf") === true;
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString();
}

function Badge({ className, children }: { className: string; children: string }) {
  return <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${className}`}>{children}</span>;
}

export function AdminOrdersTable() {
  const { idToken } = useAuth();
  const [filter, setFilter] = useState<AdminOrderFilter>("ALL");
  const [orders, setOrders] = useState<AdminOrderDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState("");

  const load = useCallback(async () => {
    if (!idToken) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetchJson<{ orders: AdminOrderDto[] }>(`/api/admin/orders?filter=${filter}`, { token: idToken });
      setOrders(res.orders);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load orders");
    } finally {
      setLoading(false);
    }
  }, [filter, idToken]);

  useEffect(() => {
    void load();
  }, [load]);

  const selected = orders.find((o) => o.id === selectedId) ?? null;

  function openOrder(id: string) {
    setSelectedId(id);
    setActionError(null);
    setRejectOpen(false);
    setRejectReason("");
  }

  function closeOrder() {
    setSelectedId(null);
    setActionError(null);
    setRejectOpen(false);
    setRejectReason("");
  }

  async function runAction(order: AdminOrderDto, body: AdminOrderAction) {
    setBusy(true);
    setActionError(null);
    try {
      const res = await fetchJson<{ order: AdminOrderDto }>(`/api/admin/orders/${order.id}`, {
        method: "PATCH",
        token: idToken,
        body: JSON.stringify(body),
      });
      setOrders((prev) => prev.map((o) => (o.id === res.order.id ? res.order : o)));
      setRejectOpen(false);
      setRejectReason("");
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Action failed");
    } finally {
      setBusy(false);
    }
  }

  function setStatus(order: AdminOrderDto, orderStatus: "CONFIRMED" | "SHIPPED" | "DELIVERED" | "CANCELLED") {
    if (orderStatus === "CANCELLED" && !window.confirm(`Cancel order ${order.orderNumber}? Reserved stock will be restored.`)) {
      return;
    }
    void runAction(order, { action: "SET_STATUS", orderStatus });
  }

  function submitReject(order: AdminOrderDto) {
    const note = rejectReason.trim();
    void runAction(order, note ? { action: "REJECT_DEKONT", paymentNote: note } : { action: "REJECT_DEKONT" });
  }

  const btn = "rounded-full px-4 py-2 text-sm font-medium disabled:opacity-50";
  const btnDark = `${btn} bg-[#171717] text-white hover:opacity-90`;
  const btnLine = `${btn} border border-neutral-300 bg-white hover:border-[#171717]`;
  const btnDanger = `${btn} border border-red-300 bg-white text-red-700 hover:bg-red-50`;

  return (
    <div>
      <h1 className="text-2xl font-semibold">Orders</h1>

      <div role="tablist" aria-label="Order filters" className="mt-4 flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button
            key={t.filter}
            type="button"
            role="tab"
            aria-selected={filter === t.filter}
            onClick={() => setFilter(t.filter)}
            className={`rounded-full px-4 py-1.5 text-sm font-medium ${
              filter === t.filter ? "bg-[#171717] text-white" : "border border-neutral-300 bg-white hover:border-[#171717]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {error && (
        <p role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}

      <div className="mt-4 overflow-x-auto rounded-2xl border border-neutral-200 bg-white">
        <table className="w-full min-w-[820px] text-left text-sm">
          <thead className="border-b border-neutral-200 text-xs uppercase tracking-wide text-neutral-500">
            <tr>
              <th scope="col" className="px-4 py-3">Order</th>
              <th scope="col" className="px-4 py-3">Customer</th>
              <th scope="col" className="px-4 py-3">Total</th>
              <th scope="col" className="px-4 py-3">Method</th>
              <th scope="col" className="px-4 py-3">Payment</th>
              <th scope="col" className="px-4 py-3">Status</th>
              <th scope="col" className="px-4 py-3">Date</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={7} className="px-4 py-8 text-center text-neutral-500">Loading…</td></tr>
            ) : orders.length === 0 ? (
              <tr><td colSpan={7} className="px-4 py-8 text-center text-neutral-500">No orders in this view.</td></tr>
            ) : (
              orders.map((o) => (
                <tr key={o.id} className="border-b border-neutral-100 last:border-0 hover:bg-neutral-50">
                  <td className="px-4 py-3">
                    <button type="button" className="font-medium underline" onClick={() => openOrder(o.id)} aria-label={`Open order ${o.orderNumber}`}>
                      {o.orderNumber}
                    </button>
                  </td>
                  <td className="px-4 py-3">
                    <p>{o.customer.name ?? o.customer.email}</p>
                    {o.customer.name && <p className="text-xs text-neutral-500">{o.customer.email}</p>}
                  </td>
                  <td className="px-4 py-3 tabular-nums">{formatPrice(o.totalCents)}</td>
                  <td className="px-4 py-3">{o.paymentMethod}</td>
                  <td className="px-4 py-3"><Badge className={PAYMENT_BADGE[o.paymentStatus]}>{o.paymentStatus}</Badge></td>
                  <td className="px-4 py-3"><Badge className={STATUS_BADGE[o.orderStatus]}>{o.orderStatus}</Badge></td>
                  <td className="px-4 py-3 text-neutral-600">{formatDate(o.createdAt)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {selected && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/40" onClick={closeOrder}>
          <aside
            role="dialog"
            aria-modal="true"
            aria-label={`Order ${selected.orderNumber}`}
            onClick={(e) => e.stopPropagation()}
            className="h-full w-full max-w-xl overflow-y-auto bg-[#F8F7F4] p-6 shadow-xl"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-xl font-semibold">{selected.orderNumber}</h2>
                <p className="text-xs text-neutral-500">{formatDate(selected.createdAt)}</p>
              </div>
              <button type="button" className={btnLine} onClick={closeOrder}>
                Close
              </button>
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
              <Badge className={PAYMENT_BADGE[selected.paymentStatus]}>{selected.paymentStatus}</Badge>
              <Badge className={STATUS_BADGE[selected.orderStatus]}>{selected.orderStatus}</Badge>
              <Badge className="bg-white text-neutral-800 border border-neutral-200">{selected.paymentMethod}</Badge>
            </div>

            <section className="mt-6">
              <h3 className="text-sm font-semibold uppercase tracking-wide text-neutral-500">Shipping</h3>
              <address className="mt-1 text-sm not-italic leading-relaxed">
                {selected.shipping.name}
                <br />
                {selected.shipping.phone}
                <br />
                {selected.shipping.address}
                <br />
                {selected.shipping.city}
              </address>
              <p className="mt-1 text-xs text-neutral-500">{selected.customer.email}</p>
            </section>

            <section className="mt-6">
              <h3 className="text-sm font-semibold uppercase tracking-wide text-neutral-500">Items</h3>
              <ul className="mt-2 divide-y divide-neutral-200 rounded-xl border border-neutral-200 bg-white">
                {selected.items.map((it) => (
                  <li key={it.id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                    <span>
                      {it.productName} <span className="text-neutral-500">· {it.size} × {it.quantity}</span>
                      {it.lookBundleId && <span className="ml-2 rounded bg-neutral-100 px-1.5 py-0.5 text-xs">Look bundle</span>}
                    </span>
                    <span className="tabular-nums">{formatPrice(it.unitPriceCents * it.quantity)}</span>
                  </li>
                ))}
              </ul>
              <dl className="mt-3 space-y-1 text-sm">
                <div className="flex justify-between"><dt>Subtotal</dt><dd className="tabular-nums">{formatPrice(selected.subtotalCents)}</dd></div>
                {selected.discountCents > 0 && (
                  <div className="flex justify-between"><dt>Bundle discount</dt><dd className="tabular-nums">-{formatPrice(selected.discountCents)}</dd></div>
                )}
                <div className="flex justify-between font-semibold"><dt>Total</dt><dd className="tabular-nums">{formatPrice(selected.totalCents)}</dd></div>
              </dl>
            </section>

            {selected.paymentMethod === "IBAN" && (
              <section className="mt-6">
                <h3 className="text-sm font-semibold uppercase tracking-wide text-neutral-500">Dekont</h3>
                {selected.dekontUrl ? (
                  <div className="mt-2">
                    {isPdf(selected.dekontUrl) ? (
                      <iframe src={selected.dekontUrl} title="Dekont PDF" className="h-96 w-full rounded-xl border border-neutral-200 bg-white" />
                    ) : (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={selected.dekontUrl} alt="Dekont receipt" className="max-h-96 w-full rounded-xl border border-neutral-200 bg-white object-contain" />
                    )}
                    <a href={selected.dekontUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block text-sm underline">
                      Open in new tab
                    </a>
                  </div>
                ) : (
                  <p className="mt-1 text-sm text-neutral-500">No Dekont uploaded yet.</p>
                )}
              </section>
            )}

            {selected.paymentNote && (
              <p className="mt-4 rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm">
                <span className="font-medium">Payment note:</span> {selected.paymentNote}
              </p>
            )}

            <section className="mt-6" aria-label="Order actions">
              {actionError && (
                <p role="alert" className="mb-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                  {actionError}
                </p>
              )}

              {selected.paymentMethod === "IBAN" && selected.paymentStatus === "WAITING_REVIEW" && selected.orderStatus !== "CANCELLED" && (
                <div className="mb-3">
                  <div className="flex flex-wrap gap-2">
                    <button type="button" className={btnDark} disabled={busy} onClick={() => void runAction(selected, { action: "APPROVE_DEKONT" })}>
                      Approve Dekont
                    </button>
                    <button type="button" className={btnDanger} disabled={busy} onClick={() => setRejectOpen((v) => !v)}>
                      Reject Dekont
                    </button>
                  </div>
                  {rejectOpen && (
                    <div className="mt-3">
                      <label htmlFor="reject-reason" className="mb-1 block text-sm font-medium">Reason (optional)</label>
                      <textarea
                        id="reject-reason"
                        rows={3}
                        maxLength={500}
                        value={rejectReason}
                        onChange={(e) => setRejectReason(e.target.value)}
                        className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm focus:border-[#171717] focus:outline-none"
                      />
                      <button type="button" className={`${btnDanger} mt-2`} disabled={busy} onClick={() => submitReject(selected)}>
                        Confirm rejection
                      </button>
                    </div>
                  )}
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                {selected.orderStatus === "PENDING" && (selected.paymentMethod === "COD" || selected.paymentStatus === "PAID") && (
                  <button type="button" className={btnLine} disabled={busy} onClick={() => setStatus(selected, "CONFIRMED")}>
                    Confirm
                  </button>
                )}
                {selected.orderStatus === "CONFIRMED" && (selected.paymentMethod === "COD" || selected.paymentStatus === "PAID") && (
                  <button type="button" className={btnLine} disabled={busy} onClick={() => setStatus(selected, "SHIPPED")}>
                    Ship
                  </button>
                )}
                {selected.orderStatus === "SHIPPED" && (
                  <button type="button" className={btnLine} disabled={busy} onClick={() => setStatus(selected, "DELIVERED")}>
                    Deliver
                  </button>
                )}
                {(selected.orderStatus === "PENDING" || selected.orderStatus === "CONFIRMED") && (
                  <button type="button" className={btnDanger} disabled={busy} onClick={() => setStatus(selected, "CANCELLED")}>
                    Cancel order
                  </button>
                )}
              </div>
            </section>
          </aside>
        </div>
      )}
    </div>
  );
}
