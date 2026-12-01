"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  Check,
  Minus,
  Plus,
  RefreshCw,
  ShoppingBag,
} from "lucide-react";
import { formatPrice } from "@/lib/format";
import { useCart } from "@/modules/cart/CartProvider";
import type {
  Category,
  ProductDto,
  ProductsApiResponse,
} from "@/modules/catalog/catalog.types";

type LoadStatus = "loading" | "error" | "not_found" | "ready";

const CATEGORY_LABELS: Readonly<Record<Category, string>> = {
  HOODIE: "Hoodies",
  TEE: "T-Shirts",
  PANTS: "Pants",
  SNEAKER: "Sneakers",
};

function isProductsApiResponse(value: unknown): value is ProductsApiResponse {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  if (!("products" in value)) {
    return false;
  }
  return Array.isArray(value.products);
}

export default function ProductDetailPage() {
  const params = useParams();
  const { addItem, setIsOpen } = useCart();

  const rawSlug = params?.slug;
  const slug =
    typeof rawSlug === "string"
      ? rawSlug
      : Array.isArray(rawSlug)
        ? (rawSlug[0] ?? "")
        : "";

  const [status, setStatus] = useState<LoadStatus>("loading");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [product, setProduct] = useState<ProductDto | null>(null);
  const [relatedProducts, setRelatedProducts] = useState<ProductDto[]>([]);

  const [activeImageUrl, setActiveImageUrl] = useState<string>("");
  const [selectedVariantId, setSelectedVariantId] = useState<string>("");
  const [quantity, setQuantity] = useState<number>(1);
  const [justAdded, setJustAdded] = useState<boolean>(false);

  const loadProduct = useCallback(async () => {
    if (slug.length === 0) {
      setStatus("not_found");
      return;
    }

    setStatus("loading");
    setErrorMessage(null);

    try {
      const response = await fetch("/api/products", { cache: "no-store" });
      if (!response.ok) {
        throw new Error(`Unable to load piece (${response.status})`);
      }

      const data: unknown = await response.json();
      if (!isProductsApiResponse(data)) {
        throw new Error("Received unexpected products response.");
      }

      const found = data.products.find((item) => item.slug === slug) ?? null;
      if (found === null) {
        setProduct(null);
        setRelatedProducts([]);
        setStatus("not_found");
        return;
      }

      const related = data.products
        .filter(
          (item) => item.category === found.category && item.id !== found.id
        )
        .slice(0, 4);

      const firstInStock = found.variants.find((variant) => variant.stock > 0);

      setProduct(found);
      setRelatedProducts(related);
      setActiveImageUrl(found.imageUrl);
      setSelectedVariantId(firstInStock?.id ?? "");
      setQuantity(1);
      setJustAdded(false);
      setStatus("ready");
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Something went wrong while loading this piece.";
      setErrorMessage(message);
      setStatus("error");
    }
  }, [slug]);

  useEffect(() => {
    void loadProduct();
  }, [loadProduct]);

  const galleryImages = useMemo(() => {
    if (product === null) {
      return [];
    }
    const unique = new Set<string>([
      product.imageUrl,
      ...product.secondaryImageUrls,
    ]);
    return Array.from(unique).filter((url) => url.trim().length > 0);
  }, [product]);

  const selectedVariant = useMemo(() => {
    if (product === null) {
      return undefined;
    }
    return product.variants.find(
      (variant) => variant.id === selectedVariantId && variant.stock > 0
    );
  }, [product, selectedVariantId]);

  const allOutOfStock = useMemo(() => {
    if (product === null) {
      return true;
    }
    return !product.variants.some((variant) => variant.stock > 0);
  }, [product]);

  const handleVariantChange = (variantId: string) => {
    setSelectedVariantId(variantId);
    setQuantity(1);
    setJustAdded(false);
  };

  const handleAddToBag = () => {
    if (product === null || selectedVariant === undefined) {
      return;
    }
    const safeQuantity = Math.max(
      1,
      Math.min(selectedVariant.stock, quantity)
    );
    addItem({
      variantId: selectedVariant.id,
      productId: product.id,
      name: product.name,
      imageUrl: product.imageUrl,
      size: selectedVariant.size,
      unitPriceCents: product.priceCents,
      quantity: safeQuantity,
    });
    setJustAdded(true);
    setIsOpen(true);
  };

  if (status === "loading") {
    return (
      <main className="min-h-screen bg-[#F8F7F4] px-4 py-8 text-[#171717] sm:px-6 lg:px-10">
        <div className="mx-auto max-w-6xl animate-pulse">
          <div className="h-4 w-28 rounded-full bg-[#171717]/10" />
          <div className="mt-8 grid gap-8 lg:grid-cols-2">
            <div className="aspect-square rounded-3xl bg-[#171717]/8" />
            <div className="space-y-4 py-4">
              <div className="h-4 w-24 rounded-full bg-[#171717]/10" />
              <div className="h-9 w-3/4 rounded-full bg-[#171717]/10" />
              <div className="h-6 w-28 rounded-full bg-[#171717]/10" />
              <div className="h-24 rounded-2xl bg-[#171717]/8" />
              <div className="h-12 w-full rounded-full bg-[#171717]/10" />
            </div>
          </div>
        </div>
      </main>
    );
  }

  if (status === "error") {
    return (
      <main className="flex min-h-[75dvh] items-center justify-center bg-[#F8F7F4] px-4 py-12 text-[#171717]">
        <div className="w-full max-w-md rounded-3xl border border-[#171717]/12 bg-white p-8 text-center shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#171717]/50">
            SLAYY Studio
          </p>
          <h1 className="mt-2 text-xl font-semibold">
            Could not load this piece
          </h1>
          <p className="mt-2 text-sm text-[#171717]/65">
            {errorMessage ?? "Please try again in a moment."}
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => void loadProduct()}
              className="inline-flex items-center gap-2 rounded-full bg-[#171717] px-5 py-2.5 text-sm font-medium text-[#F8F7F4] transition hover:bg-[#171717]/90"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              <span>Retry</span>
            </button>
            <Link
              href="/shop"
              className="inline-flex items-center gap-2 rounded-full border border-[#171717]/20 px-5 py-2.5 text-sm font-medium text-[#171717]"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Back to Shop</span>
            </Link>
          </div>
        </div>
      </main>
    );
  }

  if (status === "not_found" || product === null) {
    return (
      <main className="flex min-h-[75dvh] items-center justify-center bg-[#F8F7F4] px-4 py-12 text-[#171717]">
        <div className="w-full max-w-md rounded-3xl border border-[#171717]/12 bg-white p-8 text-center shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#171717]/50">
            404 · Piece Not Found
          </p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight">
            This piece is unavailable
          </h1>
          <p className="mt-2 text-sm text-[#171717]/65">
            It may have been archived or moved out of the current drop.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              href="/shop"
              className="inline-flex items-center gap-2 rounded-full bg-[#171717] px-5 py-2.5 text-sm font-medium text-[#F8F7F4]"
            >
              <span>Browse Shop</span>
            </Link>
            <Link
              href="/"
              className="inline-flex items-center gap-2 rounded-full border border-[#171717]/20 px-5 py-2.5 text-sm font-medium text-[#171717]"
            >
              <span>Try the Look</span>
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const maxQuantity = selectedVariant !== undefined ? selectedVariant.stock : 1;

  return (
    <main className="min-h-[calc(100dvh-64px)] overflow-x-clip bg-[#F8F7F4] px-4 py-4 text-[#171717] sm:px-6 lg:px-10 lg:py-5">
      <div className="mx-auto max-w-6xl">
        {/* Breadcrumb */}
        <nav
          aria-label="Breadcrumb"
          className="flex flex-wrap items-center gap-2 text-[11px] font-medium uppercase tracking-[0.16em] text-[#171717]/55"
        >
          <Link
            href="/shop"
            className="inline-flex items-center gap-1.5 transition hover:text-[#171717]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Shop</span>
          </Link>
          <span>/</span>
          <Link
            href={`/shop?category=${product.category}&view=stage`}
            className="transition hover:text-[#171717]"
          >
            {CATEGORY_LABELS[product.category]}
          </Link>
          <span>/</span>
          <span className="truncate text-[#171717]">{product.name}</span>
        </nav>

        {/* Product Split — Fits cleanly above the fold on 1280x720 */}
        <div className="mt-4 grid grid-cols-1 gap-6 lg:grid-cols-2 lg:items-center lg:gap-10">
          {/* Left: Studio Image Gallery */}
          <div className="space-y-3">
            <div className="flex h-[44vh] max-h-[360px] w-full items-center justify-center overflow-hidden rounded-[1.75rem] border border-[#171717]/10 bg-[#F8F7F4] p-6 sm:h-[50vh] sm:p-8 lg:h-[56vh] lg:max-h-[420px]">
              <img
                src={activeImageUrl.length > 0 ? activeImageUrl : product.imageUrl}
                alt={product.name}
                className="h-full w-full object-contain mix-blend-multiply transition duration-300"
              />
            </div>

            {galleryImages.length > 1 && (
              <div className="grid grid-cols-4 gap-2.5">
                {galleryImages.map((imageUrl, idx) => {
                  const isCurrent = imageUrl === activeImageUrl;
                  return (
                    <button
                      key={`${imageUrl}-${idx}`}
                      type="button"
                      onClick={() => setActiveImageUrl(imageUrl)}
                      aria-label={`View image ${idx + 1} of ${product.name}`}
                      aria-pressed={isCurrent}
                      className={`flex h-16 items-center justify-center overflow-hidden rounded-xl border bg-[#F8F7F4] p-2 transition lg:h-[4.5rem] ${
                        isCurrent
                          ? "border-[#171717] ring-1 ring-[#171717]"
                          : "border-[#171717]/12 opacity-70 hover:opacity-100"
                      }`}
                    >
                      <img
                        src={imageUrl}
                        alt={`${product.name} angle ${idx + 1}`}
                        className="h-full w-full object-contain mix-blend-multiply"
                      />
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right: Info & Size Selection */}
          <div className="flex flex-col justify-center">
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#171717]/50">
              SLAYY · {CATEGORY_LABELS[product.category]}
            </p>
            <h1 className="mt-1.5 text-2xl font-semibold tracking-tight lg:text-3xl">
              {product.name}
            </h1>
            <p className="mt-2 text-lg font-semibold text-[#171717] lg:text-xl">
              {formatPrice(product.priceCents)}
            </p>
            <p className="mt-2.5 text-sm leading-relaxed text-[#171717]/75">
              {product.description}
            </p>

            {/* Size Selector */}
            <div className="mt-5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold uppercase tracking-[0.16em] text-[#171717]/70">
                  Select Size
                </span>
                {selectedVariant !== undefined && selectedVariant.stock <= 3 && (
                  <span className="font-medium text-amber-800">
                    Only {selectedVariant.stock} left in size{" "}
                    {selectedVariant.size}
                  </span>
                )}
                {allOutOfStock && (
                  <span className="font-medium text-red-700">
                    Currently Sold Out
                  </span>
                )}
              </div>

              <div className="mt-2.5 flex flex-wrap gap-2">
                {product.variants.map((variant) => {
                  const isOutOfStock = variant.stock === 0;
                  const isSelected = selectedVariantId === variant.id;

                  return (
                    <button
                      key={variant.id}
                      type="button"
                      disabled={isOutOfStock}
                      onClick={() => handleVariantChange(variant.id)}
                      aria-pressed={isSelected}
                      aria-label={
                        isOutOfStock
                          ? `Size ${variant.size} out of stock`
                          : `Size ${variant.size}`
                      }
                      className={`min-w-[3rem] rounded-full border px-3.5 py-2 text-sm font-medium transition ${
                        isOutOfStock
                          ? "cursor-not-allowed border-[#171717]/10 bg-[#171717]/5 text-[#171717]/30 line-through"
                          : isSelected
                            ? "border-[#171717] bg-[#171717] text-[#F8F7F4]"
                            : "border-[#171717]/20 bg-white text-[#171717] hover:border-[#171717]"
                      }`}
                    >
                      {variant.size}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Quantity & Add to Bag */}
            <div className="mt-5 flex flex-col gap-2.5 sm:flex-row sm:items-center">
              <div className="inline-flex h-11 items-center justify-between rounded-full border border-[#171717]/20 bg-white px-2 sm:w-32">
                <button
                  type="button"
                  disabled={selectedVariant === undefined || quantity <= 1}
                  onClick={() => setQuantity((prev) => Math.max(1, prev - 1))}
                  aria-label="Decrease quantity"
                  className="flex h-8 w-8 items-center justify-center rounded-full text-[#171717] transition hover:bg-[#171717]/8 disabled:cursor-not-allowed disabled:opacity-30"
                >
                  <Minus className="h-4 w-4" aria-hidden="true" />
                </button>
                <span className="font-mono text-sm font-semibold">
                  {quantity}
                </span>
                <button
                  type="button"
                  disabled={
                    selectedVariant === undefined || quantity >= maxQuantity
                  }
                  onClick={() =>
                    setQuantity((prev) => Math.min(maxQuantity, prev + 1))
                  }
                  aria-label="Increase quantity"
                  className="flex h-8 w-8 items-center justify-center rounded-full text-[#171717] transition hover:bg-[#171717]/8 disabled:cursor-not-allowed disabled:opacity-30"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <button
                type="button"
                disabled={selectedVariant === undefined}
                onClick={handleAddToBag}
                className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-full bg-[#171717] px-6 text-sm font-semibold text-[#F8F7F4] transition hover:bg-[#171717]/90 disabled:cursor-not-allowed disabled:bg-[#171717]/25"
              >
                {justAdded ? (
                  <>
                    <Check className="h-4 w-4" aria-hidden="true" />
                    <span>Added to Bag</span>
                  </>
                ) : (
                  <>
                    <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {selectedVariant === undefined
                        ? "Sold Out"
                        : `Add to Bag · ${formatPrice(product.priceCents * quantity)}`}
                    </span>
                  </>
                )}
              </button>
            </div>

            {/* Studio Care / Delivery Note */}
            <div className="mt-5 grid grid-cols-1 gap-2.5 border-t border-[#171717]/10 pt-4 text-xs text-[#171717]/65 sm:grid-cols-2">
              <div className="rounded-2xl border border-[#171717]/10 bg-white/70 p-3">
                <p className="font-semibold uppercase tracking-[0.14em] text-[#171717]">
                  Flexible Checkout
                </p>
                <p className="mt-1">
                  Pay Cash on Delivery (COD) or instant IBAN bank transfer with
                  Dekont verification.
                </p>
              </div>
              <div className="rounded-2xl border border-[#171717]/10 bg-white/70 p-3">
                <p className="font-semibold uppercase tracking-[0.14em] text-[#171717]">
                  Save 10% With Looks
                </p>
                <p className="mt-1">
                  Bundle any complete outfit from{" "}
                  <Link href="/" className="font-medium text-[#171717] underline">
                    Try the Look
                  </Link>{" "}
                  to unlock 10% off at checkout.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Related Pieces */}
        {relatedProducts.length > 0 && (
          <section className="mt-16 border-t border-[#171717]/10 pt-10">
            <div className="flex items-end justify-between gap-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#171717]/50">
                  More In {CATEGORY_LABELS[product.category]}
                </p>
                <h2 className="mt-1 text-xl font-semibold tracking-tight">
                  You may also like
                </h2>
              </div>
              <Link
                href={`/shop?category=${product.category}&view=stage`}
                className="text-xs font-semibold uppercase tracking-[0.14em] text-[#171717]/70 underline-offset-4 hover:text-[#171717] hover:underline"
              >
                Open Stage View
              </Link>
            </div>

            <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
              {relatedProducts.map((item) => (
                <Link
                  key={item.id}
                  href={`/products/${item.slug}`}
                  className="group rounded-2xl border border-[#171717]/10 bg-white/70 p-3.5 transition hover:border-[#171717] hover:bg-white"
                >
                  <div className="flex aspect-square items-center justify-center overflow-hidden rounded-xl bg-[#F8F7F4] p-4">
                    <img
                      src={item.imageUrl}
                      alt={item.name}
                      className="h-full w-full object-contain mix-blend-multiply transition duration-300 group-hover:scale-105"
                    />
                  </div>
                  <p className="mt-3 truncate text-sm font-semibold text-[#171717]">
                    {item.name}
                  </p>
                  <p className="mt-0.5 text-xs font-medium text-[#171717]/70">
                    {formatPrice(item.priceCents)}
                  </p>
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
