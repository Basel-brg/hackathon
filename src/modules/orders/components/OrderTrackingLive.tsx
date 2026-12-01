"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { doc, onSnapshot } from "firebase/firestore";
import { z } from "zod/v4";
import { fetchJson } from "@/lib/api-client";
import { getFirebaseDb } from "@/lib/firebase-client";
import { formatPrice } from "@/lib/format";
import { uploadDekontFile } from "@/lib/storage-upload";
import { useAuth } from "@/modules/auth/AuthProvider";
import type { OrderDto, OrderStatus, PaymentStatus } from "@/modules/orders/orders.types";

const MAX_DEKONT_BYTES = 5 * 1024 * 1024;

const trackingSnapshotSchema = z.looseObject({
  orderStatus: z.enum(["PENDING", "CONFIRMED", "SHIPPED", "DELIVERED", "CANCELLED"]).optional(),
  paymentStatus: z.enum(["PENDING_COD", "WAITING_REVIEW", "PAID", "REJECTED"]).optional(),
  paymentNote: z.string().nullable().optional(),
});

export function orderStatusLabel(status: OrderStatus): string {
  switch (status) {
    case "PENDING":
      return "Pending";
    case "CONFIRMED":
      return "Confirmed";
    case "SHIPPED":
      return "Shipped";
    case "DELIVERED":
      return "Delivered";
    case "CANCELLED":
      return "Cancelled";
  }
}

export function paymentStatusLabel(status: PaymentStatus): string {
  switch (status) {
    case "PENDING_COD":
      return "Pay on delivery";
    case "WAITING_REVIEW":
      return "Receipt under review";
    case "PAID":
      return "Paid";
    case "REJECTED":
      return "Receipt rejected";
  }
}

type Tone = "neutral" | "good" | "warn" | "bad";

function toneClass(tone: Tone): string {
  switch (tone) {
    case "good":
      return "border-emerald-300 bg-emerald-50 text-emerald-800";
    case "warn":
      return "border-amber-300 bg-amber-50 text-amber-800";
    case "bad":
      return "border-red-300 bg-red-50 text-red-800";
    case "neutral":
      return "border-line bg-white text-ink";
  }
}

export function orderStatusTone(status: OrderStatus): Tone {
  if (status === "CANCELLED") return "bad";
  if (status === "DELIVERED") return "good";
  if (status === "PENDING") return "warn";
  return "neutral";
}

export function paymentStatusTone(status: PaymentStatus): Tone {
  if (status === "PAID") return "good";
  if (status === "REJECTED") return "bad";
  if (status === "WAITING_REVIEW") return "warn";
  return "neutral";
}

export function StatusBadge({ label, tone = "neutral" }: { label: string; tone?: Tone }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${toneClass(tone)}`}
    >
      {label}
    </span>
  );
}

const STEPS: OrderStatus[] = ["PENDING", "CONFIRMED", "SHIPPED", "DELIVERED"];

function errorMessage(err: unknown, fallback: string): string {
  return err instanceof Error && err.message.length > 0 ? err.message : fallback;
}

export function OrderTrackingLive({ initialOrder }: { initialOrder: OrderDto }) {
  const { user, idToken } = useAuth();
  const [order, setOrder] = useState<OrderDto>(initialOrder);
  const [live, setLive] = useState(false);
  const [liveFailed, setLiveFailed] = useState(false);
  const [confirmingCancel, setConfirmingCancel] = useState(false);
  const [busy, setBusy] = useState<"cancel" | "upload" | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [stage, setStage] = useState<string | null>(null);
  const orderId = initialOrder.id;
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    let unsubscribe: (() => void) | null = null;
    try {
      unsubscribe = onSnapshot(
        doc(getFirebaseDb(), "order_tracking", orderId),
        (snap) => {
          setLiveFailed(false);
          setLive(true);
          if (!snap.exists()) return;
          const parsed = trackingSnapshotSchema.safeParse(snap.data());
          if (!parsed.success) return;
          const { orderStatus, paymentStatus, paymentNote } = parsed.data;
          setOrder((prev) => ({
            ...prev,
            orderStatus: orderStatus ?? prev.orderStatus,
            paymentStatus: paymentStatus ?? prev.paymentStatus,
            paymentNote: paymentNote === undefined ? prev.paymentNote : paymentNote,
          }));
        },
        () => {
          setLive(false);
          setLiveFailed(true);
        },
      );
    } catch {
      setLiveFailed(true);
    }
    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, [orderId]);

  const handleCancel = useCallback(async () => {
    if (!idToken) return;
    setBusy("cancel");
    setActionError(null);
    try {
      const res = await fetchJson<{ order: OrderDto }>(`/api/orders/${orderId}`, {
        method: "PATCH",
        token: idToken,
        body: JSON.stringify({ action: "CANCEL" }),
      });
      if (mounted.current) {
        setOrder(res.order);
        setConfirmingCancel(false);
      }
    } catch (err) {
      if (mounted.current) setActionError(errorMessage(err, "Could not cancel the order."));
    } finally {
      if (mounted.current) setBusy(null);
    }
  }, [idToken, orderId]);

  function onFileChange(next: File | null) {
    setFileError(null);
    setFile(null);
    if (!next) return;
    const okType = next.type.startsWith("image/") || next.type === "application/pdf";
    if (!okType) {
      setFileError("Receipt must be an image or a PDF.");
      return;
    }
    if (next.size > MAX_DEKONT_BYTES) {
      setFileError("Receipt must be 5 MB or smaller.");
      return;
    }
    setFile(next);
  }

  async function handleReupload(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!file || !idToken || !user) return;
    setBusy("upload");
    setActionError(null);
    try {
      setStage("Uploading receipt…");
      const dekontUrl = await uploadDekontFile(file, user.firebaseUid);
      setStage("Submitting…");
      const res = await fetchJson<{ order: OrderDto }>(`/api/orders/${orderId}/dekont`, {
        method: "PATCH",
        token: idToken,
        body: JSON.stringify({ dekontUrl }),
      });
      if (mounted.current) {
        setOrder(res.order);
        setFile(null);
      }
    } catch (err) {
      if (mounted.current) setActionError(errorMessage(err, "Could not upload the receipt."));
    } finally {
      if (mounted.current) {
        setBusy(null);
        setStage(null);
      }
    }
  }

  const cancelled = order.orderStatus === "CANCELLED";
  const currentStep = STEPS.indexOf(order.orderStatus);
  const showReupload =
    order.paymentStatus === "REJECTED" &&
    order.paymentMethod === "IBAN" &&
    order.orderStatus === "PENDING";

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-widest text-muted">Order</p>
          <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
            {order.orderNumber}
          </h1>
          <p className="mt-1 text-sm text-muted">
            Placed {new Date(order.createdAt).toLocaleString()}
          </p>
        </div>
        <div className="flex flex-col items-end gap-2">
          <div className="flex flex-wrap justify-end gap-2">
            <StatusBadge label={orderStatusLabel(order.orderStatus)} tone={orderStatusTone(order.orderStatus)} />
            <StatusBadge
              label={paymentStatusLabel(order.paymentStatus)}
              tone={paymentStatusTone(order.paymentStatus)}
            />
          </div>
          {live ? (
            <span className="inline-flex items-center gap-1.5 text-xs text-muted" role="status">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
              </span>
              Live
            </span>
          ) : null}
          {liveFailed ? (
            <span className="text-xs text-muted" role="status">
              Live updates unavailable
            </span>
          ) : null}
        </div>
      </header>

      <section aria-label="Order progress" className="mt-8 rounded-lg border border-line bg-white p-5">
        {cancelled ? (
          <div className="flex items-center gap-3" role="status">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-red-600 text-sm text-white">
              ×
            </span>
            <div>
              <p className="font-medium text-ink">Order cancelled</p>
              <p className="text-sm text-muted">This order will not be shipped.</p>
            </div>
          </div>
        ) : (
          <ol className="grid grid-cols-4 gap-2">
            {STEPS.map((step, i) => {
              const done = i <= currentStep;
              return (
                <li key={step} className="flex flex-col items-center gap-2 text-center">
                  <span
                    aria-current={i === currentStep ? "step" : undefined}
                    className={`flex h-8 w-8 items-center justify-center rounded-full border text-xs font-medium ${
                      done ? "border-ink bg-ink text-white" : "border-line bg-white text-muted"
                    }`}
                  >
                    {i < currentStep ? "✓" : i + 1}
                  </span>
                  <span className={`text-xs sm:text-sm ${done ? "text-ink" : "text-muted"}`}>
                    {orderStatusLabel(step)}
                  </span>
                </li>
              );
            })}
          </ol>
        )}
      </section>

      {showReupload ? (
        <section
          role="alert"
          className="mt-6 rounded-lg border border-red-300 bg-red-50 p-5 text-red-900"
        >
          <h2 className="font-semibold">Your payment receipt was rejected</h2>
          <p className="mt-1 text-sm">
            {order.paymentNote && order.paymentNote.length > 0
              ? order.paymentNote
              : "Please upload a clear receipt of your transfer."}
          </p>
          <form onSubmit={(e) => void handleReupload(e)} className="mt-4 space-y-3">
            <div>
              <label htmlFor="reupload-dekont" className="block text-sm font-medium">
                New receipt (image or PDF, up to 5 MB)
              </label>
              <input
                id="reupload-dekont"
                type="file"
                accept="image/*,.pdf,application/pdf"
                disabled={busy !== null}
                onChange={(e) => onFileChange(e.target.files?.[0] ?? null)}
                className="mt-1 block w-full text-sm file:mr-3 file:rounded-md file:border file:border-line file:bg-white file:px-3 file:py-1.5 file:text-sm"
              />
              {file ? <p className="mt-1 text-xs">Selected: {file.name}</p> : null}
              {fileError ? <p className="mt-1 text-xs font-medium">{fileError}</p> : null}
            </div>
            <button
              type="submit"
              disabled={!file || busy !== null}
              className="rounded-md bg-ink px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
            >
              {busy === "upload" ? (stage ?? "Uploading…") : "Upload new receipt"}
            </button>
          </form>
        </section>
      ) : null}

      {order.paymentStatus === "WAITING_REVIEW" ? (
        <p className="mt-6 rounded-lg border border-line bg-white p-4 text-sm text-muted">
          We received your receipt and are reviewing it.
        </p>
      ) : null}

      <section aria-label="Items" className="mt-6 rounded-lg border border-line bg-white">
        <h2 className="border-b border-line px-5 py-3 text-sm font-semibold text-ink">Items</h2>
        <ul className="divide-y divide-line">
          {order.items.map((item) => (
            <li key={item.id} className="flex items-start justify-between gap-4 px-5 py-3 text-sm">
              <div>
                <p className="font-medium text-ink">{item.productName}</p>
                <p className="text-muted">
                  Size {item.size} · Qty {item.quantity}
                  {item.lookBundleId ? " · Look bundle" : ""}
                </p>
              </div>
              <p className="shrink-0 text-ink">{formatPrice(item.unitPriceCents * item.quantity)}</p>
            </li>
          ))}
        </ul>
        <dl className="space-y-1 border-t border-line px-5 py-4 text-sm">
          <div className="flex justify-between">
            <dt className="text-muted">Subtotal</dt>
            <dd>{formatPrice(order.subtotalCents)}</dd>
          </div>
          {order.discountCents > 0 ? (
            <div className="flex justify-between">
              <dt className="text-muted">Bundle discount</dt>
              <dd>-{formatPrice(order.discountCents)}</dd>
            </div>
          ) : null}
          <div className="flex justify-between border-t border-line pt-2 text-base font-semibold text-ink">
            <dt>Total</dt>
            <dd>{formatPrice(order.totalCents)}</dd>
          </div>
        </dl>
      </section>

      <section aria-label="Shipping address" className="mt-6 rounded-lg border border-line bg-white p-5 text-sm">
        <h2 className="font-semibold text-ink">Shipping to</h2>
        <address className="mt-2 not-italic text-muted">
          <p className="text-ink">{order.shipping.name}</p>
          <p>{order.shipping.address}</p>
          <p>{order.shipping.city}</p>
          <p>{order.shipping.phone}</p>
        </address>
        <p className="mt-3 text-muted">
          Payment: {order.paymentMethod === "COD" ? "Cash on delivery" : "Bank transfer (IBAN)"}
        </p>
      </section>

      {actionError ? (
        <p role="alert" className="mt-4 rounded-md border border-red-300 bg-red-50 p-3 text-sm text-red-800">
          {actionError}
        </p>
      ) : null}

      {order.orderStatus === "PENDING" ? (
        <div className="mt-6">
          {confirmingCancel ? (
            <div className="flex flex-wrap items-center gap-3 rounded-lg border border-line bg-white p-4 text-sm">
              <span className="text-ink">Cancel this order? This cannot be undone.</span>
              <button
                type="button"
                onClick={() => void handleCancel()}
                disabled={busy !== null}
                className="rounded-md bg-red-600 px-3 py-1.5 font-medium text-white disabled:opacity-50"
              >
                {busy === "cancel" ? "Cancelling…" : "Yes, cancel order"}
              </button>
              <button
                type="button"
                onClick={() => setConfirmingCancel(false)}
                disabled={busy !== null}
                className="rounded-md border border-line px-3 py-1.5 text-ink disabled:opacity-50"
              >
                Keep order
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmingCancel(true)}
              className="rounded-md border border-line bg-white px-4 py-2 text-sm font-medium text-ink hover:border-ink"
            >
              Cancel order
            </button>
          )}
        </div>
      ) : null}
    </div>
  );
}
