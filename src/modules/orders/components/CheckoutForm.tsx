"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { fetchJson } from "@/lib/api-client";
import { formatPrice } from "@/lib/format";
import { uploadDekontFile } from "@/lib/storage-upload";
import { useAuth } from "@/modules/auth/AuthProvider";
import { useCart } from "@/modules/cart/CartProvider";
import { shippingFormSchema } from "@/modules/orders/orders.schemas";
import type { ShippingFormInput } from "@/modules/orders/orders.schemas";
import type { OrderDto, PaymentMethod } from "@/modules/orders/orders.types";

const MAX_DEKONT_BYTES = 5 * 1024 * 1024;
const STORE_IBAN = process.env.NEXT_PUBLIC_STORE_IBAN ?? "";
const STORE_HOLDER = process.env.NEXT_PUBLIC_STORE_HOLDER ?? "";

function CopyField({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="flex items-center justify-between gap-3">
      <div className="min-w-0">
        <p className="text-xs uppercase tracking-widest text-muted">{label}</p>
        <p className="break-all font-mono text-sm text-ink">{value || "Not configured"}</p>
      </div>
      <button
        type="button"
        onClick={() => void copy()}
        disabled={value.length === 0}
        aria-label={`Copy ${label}`}
        className="shrink-0 rounded-md border border-line bg-white px-3 py-1.5 text-xs font-medium hover:border-ink disabled:opacity-50"
      >
        {copied ? "Copied" : "Copy"}
      </button>
    </div>
  );
}

export function CheckoutForm() {
  const router = useRouter();
  const { user, idToken } = useAuth();
  const { lines, summary, clearCart } = useCart();
  const [method, setMethod] = useState<PaymentMethod>("COD");
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [stage, setStage] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ShippingFormInput>({
    resolver: zodResolver(shippingFormSchema),
    defaultValues: { shippingName: user?.name ?? "", shippingPhone: "", shippingAddress: "", shippingCity: "" },
  });

  const busy = stage !== null;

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

  async function onSubmit(values: ShippingFormInput) {
    setServerError(null);
    if (!user || !idToken) {
      setServerError("Please sign in to place your order.");
      return;
    }
    if (method === "IBAN" && !file) {
      setFileError("Please attach your payment receipt.");
      return;
    }

    try {
      let dekontUrl: string | undefined;
      if (method === "IBAN" && file) {
        setStage("Uploading receipt…");
        dekontUrl = await uploadDekontFile(file, user.firebaseUid);
      }
      setStage("Placing order…");
      const items = lines.map((line) => ({
        variantId: line.variantId,
        quantity: line.quantity,
        ...(line.lookBundleId ? { lookBundleId: line.lookBundleId } : {}),
      }));
      const { order } = await fetchJson<{ order: OrderDto }>("/api/orders", {
        method: "POST",
        token: idToken,
        body: JSON.stringify({
          items,
          paymentMethod: method,
          ...(dekontUrl ? { dekontUrl } : {}),
          ...values,
        }),
      });
      clearCart();
      router.push(`/orders/${order.id}`);
    } catch (err) {
      setServerError(err instanceof Error ? err.message : "Could not place your order.");
      setStage(null);
    }
  }

  if (lines.length === 0 && !busy) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <h1 className="text-2xl font-semibold text-ink">Your bag is empty</h1>
        <p className="mt-2 text-sm text-muted">Add something you love before checking out.</p>
        <Link
          href="/shop"
          className="mt-6 inline-block rounded-md bg-ink px-5 py-2.5 text-sm font-medium text-white"
        >
          Go to shop
        </Link>
      </div>
    );
  }

  const inputClass =
    "mt-1 block w-full rounded-md border border-line bg-white px-3 py-2 text-sm text-ink focus:border-ink focus:outline-none";

  const fields: { name: keyof ShippingFormInput; label: string; autoComplete: string; type?: string }[] = [
    { name: "shippingName", label: "Full name", autoComplete: "name" },
    { name: "shippingPhone", label: "Phone", autoComplete: "tel", type: "tel" },
    { name: "shippingAddress", label: "Address", autoComplete: "street-address" },
    { name: "shippingCity", label: "City", autoComplete: "address-level2" },
  ];

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
      <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">Checkout</h1>
      <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_380px]">
        <form
          onSubmit={(e) => void handleSubmit(onSubmit)(e)}
          noValidate
          className="space-y-6"
          aria-label="Checkout"
        >
          <fieldset disabled={busy} className="space-y-4 rounded-lg border border-line bg-white p-5">
            <legend className="px-1 text-sm font-semibold text-ink">Shipping</legend>
            {fields.map((f) => {
              const err = errors[f.name]?.message;
              return (
                <div key={f.name}>
                  <label htmlFor={f.name} className="block text-sm font-medium text-ink">
                    {f.label}
                  </label>
                  <input
                    id={f.name}
                    type={f.type ?? "text"}
                    autoComplete={f.autoComplete}
                    aria-invalid={err ? true : undefined}
                    aria-describedby={err ? `${f.name}-error` : undefined}
                    className={inputClass}
                    {...register(f.name)}
                  />
                  {err ? (
                    <p id={`${f.name}-error`} className="mt-1 text-xs text-red-700">
                      {err}
                    </p>
                  ) : null}
                </div>
              );
            })}
          </fieldset>

          <fieldset disabled={busy} className="space-y-3 rounded-lg border border-line bg-white p-5">
            <legend className="px-1 text-sm font-semibold text-ink">Payment</legend>
            <label className="flex items-center gap-3 text-sm text-ink">
              <input
                type="radio"
                name="paymentMethod"
                value="COD"
                checked={method === "COD"}
                onChange={() => setMethod("COD")}
              />
              Cash on delivery
            </label>
            <label className="flex items-center gap-3 text-sm text-ink">
              <input
                type="radio"
                name="paymentMethod"
                value="IBAN"
                checked={method === "IBAN"}
                onChange={() => setMethod("IBAN")}
              />
              Bank transfer (IBAN)
            </label>

            {method === "IBAN" ? (
              <div className="space-y-4 rounded-md border border-line bg-canvas p-4">
                <p className="text-sm text-muted">
                  Transfer the total to the account below, then attach your receipt (dekont).
                </p>
                <CopyField label="IBAN" value={STORE_IBAN} />
                <CopyField label="Account holder" value={STORE_HOLDER} />
                <div>
                  <label htmlFor="dekont" className="block text-sm font-medium text-ink">
                    Dekont (image or PDF, up to 5 MB)
                  </label>
                  <input
                    id="dekont"
                    type="file"
                    accept="image/*,.pdf,application/pdf"
                    onChange={(e) => onFileChange(e.target.files?.[0] ?? null)}
                    className="mt-1 block w-full text-sm file:mr-3 file:rounded-md file:border file:border-line file:bg-white file:px-3 file:py-1.5 file:text-sm"
                  />
                  {file ? <p className="mt-1 text-xs text-muted">Selected: {file.name}</p> : null}
                  {fileError ? (
                    <p role="alert" className="mt-1 text-xs text-red-700">
                      {fileError}
                    </p>
                  ) : null}
                </div>
              </div>
            ) : null}
          </fieldset>

          {serverError ? (
            <p role="alert" className="rounded-md border border-red-300 bg-red-50 p-3 text-sm text-red-800">
              {serverError}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-md bg-ink px-5 py-3 text-sm font-medium text-white disabled:opacity-50"
          >
            {stage ?? `Place order · ${formatPrice(summary.totalCents)}`}
          </button>
        </form>

        <aside aria-label="Order summary" className="h-fit rounded-lg border border-line bg-white lg:sticky lg:top-6">
          <h2 className="border-b border-line px-5 py-3 text-sm font-semibold text-ink">Order summary</h2>
          <ul className="divide-y divide-line">
            {lines.map((line) => (
              <li
                key={`${line.variantId}:${line.lookBundleId ?? ""}`}
                className="flex items-start justify-between gap-3 px-5 py-3 text-sm"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium text-ink">{line.name}</p>
                  <p className="text-muted">
                    Size {line.size} · Qty {line.quantity}
                    {line.lookBundleId ? " · Look bundle" : ""}
                  </p>
                </div>
                <p className="shrink-0 text-ink">{formatPrice(line.unitPriceCents * line.quantity)}</p>
              </li>
            ))}
          </ul>
          <dl className="space-y-1 border-t border-line px-5 py-4 text-sm">
            <div className="flex justify-between">
              <dt className="text-muted">Subtotal</dt>
              <dd>{formatPrice(summary.subtotalCents)}</dd>
            </div>
            {summary.bundleDiscountPreviewCents > 0 ? (
              <div className="flex justify-between">
                <dt className="text-muted">Bundle discount</dt>
                <dd>-{formatPrice(summary.bundleDiscountPreviewCents)}</dd>
              </div>
            ) : null}
            <div className="flex justify-between border-t border-line pt-2 text-base font-semibold text-ink">
              <dt>Total</dt>
              <dd>{formatPrice(summary.totalCents)}</dd>
            </div>
          </dl>
        </aside>
      </div>
    </div>
  );
}
