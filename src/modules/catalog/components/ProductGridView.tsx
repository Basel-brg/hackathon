"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ShoppingBag } from "lucide-react";
import { formatPrice } from "@/lib/format";
import { useCart } from "@/modules/cart/CartProvider";
import type { Category, ProductDto } from "../catalog.types";
import type { StageCartLineInput } from "./HangingRailStage";

export interface ProductGridViewProps {
  products: ProductDto[];
  onAddToCart?: (line: StageCartLineInput) => void;
}

const CATEGORY_BADGES: Readonly<Record<Category, string>> = {
  HOODIE: "Hoodie",
  TEE: "T-Shirt",
  PANTS: "Pants",
  SNEAKER: "Sneaker",
};

interface ProductGridCardProps {
  product: ProductDto;
  onAddToCart?: (line: StageCartLineInput) => void;
}

function ProductGridCard({ product, onAddToCart }: ProductGridCardProps) {
  const { addItem, setIsOpen } = useCart();

  const firstAvailable = useMemo(
    () => product.variants.find((variant) => variant.stock > 0),
    [product.variants]
  );

  const [selectedVariantId, setSelectedVariantId] = useState<string>(
    firstAvailable?.id ?? ""
  );

  const activeVariant = useMemo(() => {
    const direct = product.variants.find(
      (variant) => variant.id === selectedVariantId && variant.stock > 0
    );
    return direct ?? firstAvailable;
  }, [firstAvailable, product.variants, selectedVariantId]);

  const handleAdd = () => {
    if (activeVariant === undefined) {
      return;
    }
    const line: StageCartLineInput = {
      variantId: activeVariant.id,
      productId: product.id,
      name: product.name,
      imageUrl: product.imageUrl,
      size: activeVariant.size,
      unitPriceCents: product.priceCents,
      quantity: 1,
    };
    addItem(line);
    setIsOpen(true);
    if (onAddToCart !== undefined) {
      onAddToCart(line);
    }
  };

  return (
    <article className="group flex flex-col justify-between rounded-3xl border border-[#171717]/10 bg-white/80 p-4 transition hover:border-[#171717]/35 hover:bg-white">
      <div>
        <Link
          href={`/products/${product.slug}`}
          className="relative flex aspect-square items-center justify-center overflow-hidden rounded-2xl bg-[#F8F7F4] p-5"
        >
          <span className="absolute left-3 top-3 rounded-full bg-white/90 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#171717]/65">
            {CATEGORY_BADGES[product.category]}
          </span>
          <img
            src={product.imageUrl}
            alt={product.name}
            className="h-full w-full object-contain mix-blend-multiply transition duration-300 group-hover:scale-105"
          />
        </Link>

        <div className="mt-4 flex items-start justify-between gap-3">
          <Link
            href={`/products/${product.slug}`}
            className="line-clamp-1 text-sm font-semibold text-[#171717] hover:underline sm:text-base"
          >
            {product.name}
          </Link>
          <p className="shrink-0 text-sm font-semibold text-[#171717]">
            {formatPrice(product.priceCents)}
          </p>
        </div>

        <p className="mt-1 line-clamp-2 text-xs text-[#171717]/60">
          {product.description}
        </p>
      </div>

      <div className="mt-4 border-t border-[#171717]/8 pt-3">
        <div className="flex flex-wrap gap-1.5">
          {product.variants.map((variant) => {
            const isOutOfStock = variant.stock === 0;
            const isSelected = activeVariant?.id === variant.id;
            return (
              <button
                key={variant.id}
                type="button"
                disabled={isOutOfStock}
                title={isOutOfStock ? "Out of stock" : `Size ${variant.size}`}
                aria-pressed={isSelected}
                onClick={() => setSelectedVariantId(variant.id)}
                className={`min-w-[2.1rem] rounded-full border px-2 py-1 text-[11px] font-medium transition ${
                  isOutOfStock
                    ? "cursor-not-allowed border-[#171717]/10 bg-[#171717]/5 text-[#171717]/30 line-through"
                    : isSelected
                      ? "border-[#171717] bg-[#171717] text-[#F8F7F4]"
                      : "border-[#171717]/20 bg-[#F8F7F4] text-[#171717] hover:border-[#171717]"
                }`}
              >
                {variant.size}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          disabled={activeVariant === undefined}
          onClick={handleAdd}
          className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#171717] px-4 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-[#F8F7F4] transition hover:bg-[#171717]/90 disabled:cursor-not-allowed disabled:bg-[#171717]/25"
        >
          <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{activeVariant === undefined ? "Sold Out" : "Add to Bag"}</span>
        </button>
      </div>
    </article>
  );
}

export function ProductGridView({
  products,
  onAddToCart,
}: ProductGridViewProps) {
  return (
    <div
      data-testid="product-grid-view"
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
    >
      {products.map((product) => (
        <ProductGridCard
          key={product.id}
          product={product}
          onAddToCart={onAddToCart}
        />
      ))}
    </div>
  );
}
