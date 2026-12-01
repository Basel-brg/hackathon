"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, ShoppingBag, Sparkles, X } from "lucide-react";
import { formatPrice } from "@/lib/format";
import { useCart } from "@/modules/cart/CartProvider";
import type { LookDto, LookItemDto } from "../catalog.types";

export interface LookBundleModalProps {
  look: LookDto;
  isOpen: boolean;
  onClose: () => void;
}

function buildInitialSelections(
  items: readonly LookItemDto[]
): Record<string, string> {
  const initial: Record<string, string> = {};
  for (const item of items) {
    const firstAvailable = item.product.variants.find(
      (variant) => variant.stock > 0
    );
    if (firstAvailable !== undefined) {
      initial[item.id] = firstAvailable.id;
    }
  }
  return initial;
}

export function LookBundleModal({
  look,
  isOpen,
  onClose,
}: LookBundleModalProps) {
  const { addLookBundle, setIsOpen } = useCart();
  const [selectedByItemId, setSelectedByItemId] = useState<
    Record<string, string>
  >(() => buildInitialSelections(look.items));

  useEffect(() => {
    if (isOpen) {
      setSelectedByItemId(buildInitialSelections(look.items));
    }
  }, [isOpen, look]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose]);

  const pricing = useMemo(() => {
    const subtotalCents = look.items.reduce(
      (sum, item) => sum + item.product.priceCents,
      0
    );
    const discountCents = Math.round(
      (subtotalCents * look.bundleDiscountPct) / 100
    );
    const totalCents = Math.max(0, subtotalCents - discountCents);
    return { subtotalCents, discountCents, totalCents };
  }, [look.items, look.bundleDiscountPct]);

  const unavailableCount = useMemo(() => {
    return look.items.filter(
      (item) => !item.product.variants.some((variant) => variant.stock > 0)
    ).length;
  }, [look.items]);

  const allItemsSelected = useMemo(() => {
    if (look.items.length === 0) {
      return false;
    }
    return look.items.every((item) => {
      const selectedVariantId = selectedByItemId[item.id];
      if (selectedVariantId === undefined) {
        return false;
      }
      return item.product.variants.some(
        (variant) => variant.id === selectedVariantId && variant.stock > 0
      );
    });
  }, [look.items, selectedByItemId]);

  if (!isOpen) {
    return null;
  }

  const handleSelectVariant = (itemId: string, variantId: string) => {
    setSelectedByItemId((prev) => ({
      ...prev,
      [itemId]: variantId,
    }));
  };

  const handleAddFullLook = () => {
    if (!allItemsSelected) {
      return;
    }

    const bundleLines = look.items.flatMap((item) => {
      const chosenVariantId = selectedByItemId[item.id];
      const chosenVariant = item.product.variants.find(
        (variant) => variant.id === chosenVariantId && variant.stock > 0
      );
      if (chosenVariant === undefined) {
        return [];
      }
      return [
        {
          variantId: chosenVariant.id,
          productId: item.product.id,
          name: item.product.name,
          imageUrl: item.product.imageUrl,
          size: chosenVariant.size,
          unitPriceCents: item.product.priceCents,
          quantity: 1,
          lookBundleId: look.id,
        },
      ];
    });

    if (bundleLines.length !== look.items.length) {
      return;
    }

    addLookBundle(look.id, bundleLines);
    setIsOpen(true);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#171717]/55 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="look-bundle-modal-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="flex max-h-[90dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl bg-[#F8F7F4] text-[#171717] shadow-2xl sm:rounded-3xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#171717]/10 px-5 py-4 sm:px-6 sm:py-5">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#171717] px-2.5 py-1 text-[11px] font-medium uppercase tracking-[0.16em] text-[#F8F7F4]">
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              <span>Save {look.bundleDiscountPct}% Full Look</span>
            </div>
            <h2
              id="look-bundle-modal-title"
              className="mt-2 truncate text-lg font-semibold tracking-tight sm:text-xl"
            >
              {look.title}
            </h2>
            <p className="mt-0.5 text-xs text-[#171717]/65 sm:text-sm">
              Select a size for each piece to unlock your{" "}
              {look.bundleDiscountPct}% bundle discount.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close bundle modal"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#171717]/15 text-[#171717] transition hover:bg-[#171717] hover:text-[#F8F7F4]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Piece list */}
        <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4 sm:px-6">
          {look.items.length === 0 && (
            <div className="rounded-2xl border border-[#171717]/10 bg-white/70 p-6 text-center text-sm text-[#171717]/70">
              No pieces are linked to this look yet.
            </div>
          )}

          {look.items.map((item) => {
            const selectedVariantId = selectedByItemId[item.id];
            const hasInStockVariant = item.product.variants.some(
              (variant) => variant.stock > 0
            );

            return (
              <div
                key={item.id}
                className="rounded-2xl border border-[#171717]/10 bg-white/80 p-3.5 sm:p-4"
              >
                <div className="flex items-center gap-3.5">
                  <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[#F8F7F4] p-2">
                    <img
                      src={item.product.imageUrl}
                      alt={item.product.name}
                      className="h-full w-full object-contain mix-blend-multiply"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-[#171717]/50">
                      {item.product.category}
                    </p>
                    <p className="truncate text-sm font-semibold text-[#171717] sm:text-base">
                      {item.product.name}
                    </p>
                    <p className="mt-0.5 text-sm font-medium text-[#171717]/80">
                      {formatPrice(item.product.priceCents)}
                    </p>
                  </div>
                </div>

                <div className="mt-3">
                  <div className="flex items-center justify-between text-xs text-[#171717]/60">
                    <span>Size</span>
                    {!hasInStockVariant && (
                      <span className="font-medium text-red-700">
                        Sold out
                      </span>
                    )}
                  </div>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {item.product.variants.map((variant) => {
                      const isOutOfStock = variant.stock === 0;
                      const isSelected = selectedVariantId === variant.id;

                      return (
                        <button
                          key={variant.id}
                          type="button"
                          disabled={isOutOfStock}
                          onClick={() =>
                            handleSelectVariant(item.id, variant.id)
                          }
                          aria-pressed={isSelected}
                          aria-label={
                            isOutOfStock
                              ? `${item.product.name} size ${variant.size} out of stock`
                              : `${item.product.name} size ${variant.size}`
                          }
                          className={`inline-flex min-w-[2.75rem] items-center justify-center gap-1 rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                            isOutOfStock
                              ? "cursor-not-allowed border-[#171717]/10 bg-[#171717]/5 text-[#171717]/30 line-through"
                              : isSelected
                                ? "border-[#171717] bg-[#171717] text-[#F8F7F4]"
                                : "border-[#171717]/20 bg-[#F8F7F4] text-[#171717] hover:border-[#171717]"
                          }`}
                        >
                          {isSelected && (
                            <Check className="h-3 w-3" aria-hidden="true" />
                          )}
                          <span>{variant.size}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer summary + CTA */}
        <div className="border-t border-[#171717]/10 bg-[#F8F7F4] px-5 py-4 sm:px-6 sm:py-5">
          {unavailableCount > 0 && (
            <p className="mb-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
              {unavailableCount === 1
                ? "One piece in this look is currently out of stock, so the full bundle cannot be added."
                : `${unavailableCount} pieces in this look are currently out of stock, so the full bundle cannot be added.`}
            </p>
          )}

          <div className="space-y-1.5 text-sm">
            <div className="flex items-center justify-between text-[#171717]/65">
              <span>Pieces subtotal ({look.items.length})</span>
              <span className="line-through">
                {formatPrice(pricing.subtotalCents)}
              </span>
            </div>
            <div className="flex items-center justify-between text-emerald-800">
              <span>Look bundle savings ({look.bundleDiscountPct}%)</span>
              <span>-{formatPrice(pricing.discountCents)}</span>
            </div>
            <div className="flex items-center justify-between border-t border-[#171717]/10 pt-2 text-base font-semibold text-[#171717]">
              <span>Bundle total</span>
              <span>{formatPrice(pricing.totalCents)}</span>
            </div>
          </div>

          <button
            type="button"
            disabled={!allItemsSelected}
            onClick={handleAddFullLook}
            className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#171717] px-5 py-3.5 text-sm font-semibold tracking-wide text-[#F8F7F4] transition hover:bg-[#171717]/90 disabled:cursor-not-allowed disabled:bg-[#171717]/30"
          >
            <ShoppingBag className="h-4 w-4" aria-hidden="true" />
            <span>
              Add Full Look to Bag · {formatPrice(pricing.totalCents)}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
