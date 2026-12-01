"use client";

import Link from "next/link";
import { useEffect } from "react";
import { formatPrice } from "@/lib/format";
import { useCart } from "./CartProvider";

export function CartToggleButton({ className = "" }: { className?: string }) {
  const { summary, setIsOpen } = useCart();
  return (
    <button
      type="button"
      onClick={() => setIsOpen(true)}
      className={`text-sm font-medium text-ink hover:opacity-70 ${className}`}
    >
      Bag ({summary.itemCount})
    </button>
  );
}

export function CartDrawer() {
  const { lines, summary, isOpen, setIsOpen, updateQty, removeItem } = useCart();

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsOpen(false);
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [isOpen, setIsOpen]);

  return (
    <div className={isOpen ? "fixed inset-0 z-50" : "pointer-events-none fixed inset-0 z-50"} aria-hidden={!isOpen}>
      <div
        onClick={() => setIsOpen(false)}
        className={`absolute inset-0 bg-ink/40 transition-opacity duration-300 ${isOpen ? "opacity-100" : "opacity-0"}`}
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Shopping bag"
        className={`absolute right-0 top-0 flex h-full w-full flex-col border-l border-line bg-surface shadow-xl transition-transform duration-300 sm:max-w-md ${
          isOpen ? "translate-x-0" : "translate-x-full"
        }`}
      >
        <header className="flex items-center justify-between border-b border-line px-5 py-4">
          <h2 className="text-sm font-semibold uppercase tracking-widest text-ink">
            Your bag ({summary.itemCount})
          </h2>
          <button
            type="button"
            onClick={() => setIsOpen(false)}
            tabIndex={isOpen ? 0 : -1}
            aria-label="Close bag"
            className="rounded px-2 py-1 text-xl leading-none text-ink hover:bg-canvas focus:outline-none focus-visible:ring-2 focus-visible:ring-ink"
          >
            ×
          </button>
        </header>

        {lines.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-2 px-5 text-center">
            <p className="text-base font-medium text-ink">Your bag is empty</p>
            <p className="text-sm text-muted">Shop a look and it will show up here.</p>
          </div>
        ) : (
          <ul className="flex-1 divide-y divide-line overflow-y-auto px-5">
            {lines.map((line) => (
              <li key={`${line.variantId}:${line.lookBundleId ?? ""}`} className="flex gap-4 py-4">
                <div className="h-24 w-20 shrink-0 bg-canvas">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={line.imageUrl}
                    alt={line.name}
                    className="cutout-blend h-full w-full object-contain mix-blend-multiply"
                  />
                </div>
                <div className="flex min-w-0 flex-1 flex-col justify-between">
                  <div>
                    <p className="truncate text-sm font-medium text-ink">{line.name}</p>
                    <p className="text-xs text-muted">Size {line.size}</p>
                    {line.lookBundleId !== undefined && (
                      <span className="mt-1 inline-block border border-line px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wider text-ink">
                        Look bundle
                      </span>
                    )}
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center border border-line">
                      <button
                        type="button"
                        aria-label={`Decrease quantity of ${line.name}`}
                        onClick={() => updateQty(line.variantId, line.quantity - 1, line.lookBundleId)}
                        className="h-7 w-7 text-ink hover:bg-canvas"
                      >
                        −
                      </button>
                      <span className="w-7 text-center text-sm text-ink" aria-live="polite">
                        {line.quantity}
                      </span>
                      <button
                        type="button"
                        aria-label={`Increase quantity of ${line.name}`}
                        disabled={line.quantity >= 10}
                        onClick={() => updateQty(line.variantId, line.quantity + 1, line.lookBundleId)}
                        className="h-7 w-7 text-ink hover:bg-canvas disabled:text-muted"
                      >
                        +
                      </button>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-sm text-ink">{formatPrice(line.unitPriceCents * line.quantity)}</span>
                      <button
                        type="button"
                        onClick={() => removeItem(line.variantId, line.lookBundleId)}
                        className="text-xs text-muted underline hover:text-ink"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}

        {lines.length > 0 && (
          <footer className="space-y-2 border-t border-line px-5 py-4">
            <div className="flex justify-between text-sm text-muted">
              <span>Subtotal</span>
              <span>{formatPrice(summary.subtotalCents)}</span>
            </div>
            {summary.bundleDiscountPreviewCents > 0 && (
              <div className="flex justify-between text-sm text-ink">
                <span>Look bundle −10%</span>
                <span>−{formatPrice(summary.bundleDiscountPreviewCents)}</span>
              </div>
            )}
            <div className="flex justify-between border-t border-line pt-2 text-base font-semibold text-ink">
              <span>Total</span>
              <span>{formatPrice(summary.totalCents)}</span>
            </div>
            <Link
              href="/checkout"
              onClick={() => setIsOpen(false)}
              className="mt-2 block w-full bg-ink py-3 text-center text-sm font-medium uppercase tracking-widest text-surface hover:opacity-90"
            >
              Checkout
            </Link>
          </footer>
        )}
      </aside>
    </div>
  );
}
