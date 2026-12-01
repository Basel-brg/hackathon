"use client";

import Link from "next/link";
import {
  type PointerEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  ShoppingBag,
} from "lucide-react";
import { formatPrice } from "@/lib/format";
import { useCart } from "@/modules/cart/CartProvider";
import type { Category, ProductDto } from "../catalog.types";

export interface StageCartLineInput {
  variantId: string;
  productId: string;
  name: string;
  imageUrl: string;
  size: string;
  unitPriceCents: number;
  quantity: number;
}

export interface HangingRailStageProps {
  products: ProductDto[];
  category: Exclude<Category, "SNEAKER">;
  onAddToCart?: (line: StageCartLineInput) => void;
}

const CATEGORY_HEADING: Readonly<Record<Exclude<Category, "SNEAKER">, string>> =
  {
    HOODIE: "Hoodies Rail",
    TEE: "T-Shirts Rail",
    PANTS: "Pants Rail",
  };

function formatCounter(index: number): string {
  return String(index + 1).padStart(2, "0");
}

export function HangingRailStage({
  products,
  category,
  onAddToCart,
}: HangingRailStageProps) {
  const { addItem, setIsOpen } = useCart();

  const [activeIndex, setActiveIndex] = useState<number>(0);
  const [swayCycle, setSwayCycle] = useState<number>(0);
  const [selectedSizesByProduct, setSelectedSizesByProduct] = useState<
    Record<string, string>
  >({});
  const [isDragging, setIsDragging] = useState<boolean>(false);

  const trackRef = useRef<HTMLDivElement | null>(null);
  const slideRefs = useRef<Array<HTMLDivElement | null>>([]);
  const dragRef = useRef<{
    active: boolean;
    pointerId: number;
    startX: number;
    startScrollLeft: number;
    moved: boolean;
  }>({
    active: false,
    pointerId: -1,
    startX: 0,
    startScrollLeft: 0,
    moved: false,
  });

  useEffect(() => {
    setActiveIndex(0);
    setSwayCycle((prev) => prev + 1);
    const container = trackRef.current;
    if (container !== null) {
      container.scrollLeft = 0;
    }
  }, [category, products.length]);

  const safeActiveIndex =
    products.length > 0 ? Math.min(activeIndex, products.length - 1) : 0;
  const activeProduct = products[safeActiveIndex] ?? null;

  const activeVariantId = useMemo(() => {
    if (activeProduct === null) {
      return "";
    }
    const stored = selectedSizesByProduct[activeProduct.id];
    if (
      stored !== undefined &&
      activeProduct.variants.some((v) => v.id === stored && v.stock > 0)
    ) {
      return stored;
    }
    const firstAvailable = activeProduct.variants.find((v) => v.stock > 0);
    return firstAvailable?.id ?? "";
  }, [activeProduct, selectedSizesByProduct]);

  const activeVariant = useMemo(() => {
    if (activeProduct === null) {
      return undefined;
    }
    return activeProduct.variants.find(
      (variant) => variant.id === activeVariantId && variant.stock > 0
    );
  }, [activeProduct, activeVariantId]);

  const scrollToSlide = useCallback(
    (targetIndex: number) => {
      if (products.length === 0) {
        return;
      }
      const bounded = Math.max(0, Math.min(products.length - 1, targetIndex));
      setActiveIndex(bounded);
      setSwayCycle((prev) => prev + 1);

      const container = trackRef.current;
      const slide = slideRefs.current[bounded];
      if (container !== null && slide !== null && slide !== undefined) {
        const targetScrollLeft =
          slide.offsetLeft - (container.clientWidth - slide.clientWidth) / 2;
        if (typeof container.scrollTo === "function") {
          container.scrollTo({
            left: Math.max(0, targetScrollLeft),
            behavior: "smooth",
          });
        } else {
          container.scrollLeft = Math.max(0, targetScrollLeft);
        }
      }
    },
    [products.length]
  );

  useEffect(() => {
    const container = trackRef.current;
    if (container === null || products.length === 0) {
      return;
    }

    let frameId = 0;

    const syncClosest = () => {
      const center = container.scrollLeft + container.clientWidth / 2;
      let closest = 0;
      let minDist = Number.POSITIVE_INFINITY;

      for (let i = 0; i < products.length; i += 1) {
        const slide = slideRefs.current[i];
        if (slide === null || slide === undefined) {
          continue;
        }
        const slideCenter = slide.offsetLeft + slide.clientWidth / 2;
        const dist = Math.abs(center - slideCenter);
        if (dist < minDist) {
          minDist = dist;
          closest = i;
        }
      }

      setActiveIndex((prev) => {
        if (prev !== closest) {
          setSwayCycle((cycle) => cycle + 1);
          return closest;
        }
        return prev;
      });
    };

    const handleScroll = () => {
      if (frameId !== 0) {
        cancelAnimationFrame(frameId);
      }
      frameId = requestAnimationFrame(syncClosest);
    };

    container.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      container.removeEventListener("scroll", handleScroll);
      if (frameId !== 0) {
        cancelAnimationFrame(frameId);
      }
    };
  }, [products.length]);

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "touch") {
      return;
    }
    const target = event.target;
    if (target instanceof Element && target.closest("button, a") !== null) {
      return;
    }
    const container = trackRef.current;
    if (container === null) {
      return;
    }

    dragRef.current = {
      active: true,
      pointerId: event.pointerId,
      startX: event.clientX,
      startScrollLeft: container.scrollLeft,
      moved: false,
    };
    setIsDragging(true);
    container.setPointerCapture(event.pointerId);
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) {
      return;
    }
    const container = trackRef.current;
    if (container === null) {
      return;
    }
    const deltaX = event.clientX - dragRef.current.startX;
    if (Math.abs(deltaX) > 4) {
      dragRef.current.moved = true;
    }
    container.scrollLeft = dragRef.current.startScrollLeft - deltaX;
  };

  const finishDrag = (event: PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) {
      return;
    }
    const container = trackRef.current;
    if (
      container !== null &&
      container.hasPointerCapture(dragRef.current.pointerId)
    ) {
      container.releasePointerCapture(dragRef.current.pointerId);
    }
    dragRef.current.active = false;
    setIsDragging(false);
    if (dragRef.current.moved) {
      event.preventDefault();
    }
  };

  const handleAddActive = () => {
    if (activeProduct === null || activeVariant === undefined) {
      return;
    }
    const line: StageCartLineInput = {
      variantId: activeVariant.id,
      productId: activeProduct.id,
      name: activeProduct.name,
      imageUrl: activeProduct.imageUrl,
      size: activeVariant.size,
      unitPriceCents: activeProduct.priceCents,
      quantity: 1,
    };
    addItem(line);
    setIsOpen(true);
    if (onAddToCart !== undefined) {
      onAddToCart(line);
    }
  };

  if (products.length === 0 || activeProduct === null) {
    return null;
  }

  return (
    <section
      data-testid="hanging-rail-stage"
      aria-label={`${CATEGORY_HEADING[category]} interactive stage`}
      className="relative flex flex-col justify-between overflow-x-clip rounded-[1.75rem] border border-[#171717]/10 bg-[#F8F7F4] p-3 text-[#171717] sm:p-4 lg:h-full lg:min-h-0 lg:flex-1 lg:px-6 lg:py-3"
    >
      <style>{`
        @keyframes pendulumSway {
          0% {
            transform: rotate(0deg);
          }
          18% {
            transform: rotate(4deg);
          }
          38% {
            transform: rotate(-3.5deg);
          }
          58% {
            transform: rotate(2.1deg);
          }
          78% {
            transform: rotate(-1deg);
          }
          100% {
            transform: rotate(0deg);
          }
        }
        .slayy-pendulum-active {
          transform-origin: 50% 14px;
          animation: pendulumSway 1.5s cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }
        .slayy-rail-scroll::-webkit-scrollbar {
          display: none;
        }
        .slayy-rail-scroll {
          -ms-overflow-style: none;
          scrollbar-width: none;
        }
      `}</style>

      {/* Stage Header */}
      <div className="flex shrink-0 items-center justify-between px-1 sm:px-2">
        <div className="flex items-baseline gap-3">
          <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-[#171717]/45">
            Swipe The Rail · {CATEGORY_HEADING[category]}
          </p>
          <p className="font-mono text-xs text-[#171717]/60">
            {formatCounter(safeActiveIndex)} / {formatCounter(products.length - 1)}
          </p>
        </div>

        {products.length > 1 && (
          <div className="hidden items-center gap-1.5 sm:flex">
            <button
              type="button"
              onClick={() => scrollToSlide(safeActiveIndex - 1)}
              disabled={safeActiveIndex === 0}
              aria-label="Previous garment on rail"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-[#171717]/15 bg-white/80 text-[#171717] transition hover:bg-[#171717] hover:text-[#F8F7F4] disabled:cursor-not-allowed disabled:opacity-30"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => scrollToSlide(safeActiveIndex + 1)}
              disabled={safeActiveIndex === products.length - 1}
              aria-label="Next garment on rail"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-[#171717]/15 bg-white/80 text-[#171717] transition hover:bg-[#171717] hover:text-[#F8F7F4] disabled:cursor-not-allowed disabled:opacity-30"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      {/* Horizontal Clothesline Rail + Suspended Garments */}
      <div className="mt-2 flex min-h-0 flex-1 flex-col justify-center">
        <div className="relative w-full">
          {/* Continuous minimalist top rail aligned with the real hanger hook (hidden for PANTS) */}
          {category !== "PANTS" && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-[14px] z-0 flex items-center sm:top-[15px]"
            >
              <span className="h-2.5 w-2.5 rounded-full bg-[#171717]/80" />
              <div className="h-[3px] flex-1 bg-gradient-to-r from-[#171717]/40 via-[#171717]/90 to-[#171717]/40 shadow-[0_2px_8px_rgba(23,23,23,0.16)]" />
              <span className="h-2.5 w-2.5 rounded-full bg-[#171717]/80" />
            </div>
          )}

          {/* Swipeable Snap Track */}
          <div
            ref={trackRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={finishDrag}
            onPointerCancel={finishDrag}
            onKeyDown={(event) => {
              if (event.key === "ArrowRight") {
                scrollToSlide(safeActiveIndex + 1);
              } else if (event.key === "ArrowLeft") {
                scrollToSlide(safeActiveIndex - 1);
              }
            }}
            tabIndex={0}
            aria-label="Garments hanging on studio rail"
            style={{ scrollSnapType: "x mandatory" }}
            className={`slayy-rail-scroll relative z-10 flex snap-x snap-mandatory items-start gap-4 overflow-x-auto px-[12vw] pb-1 pt-0 outline-none sm:gap-8 sm:px-[24vw] lg:px-[32%] ${
              isDragging ? "cursor-grabbing select-none" : "cursor-grab"
            }`}
          >
            {products.map((product, index) => {
              const isActive = index === safeActiveIndex;

              return (
                <div
                  key={product.id}
                  ref={(node) => {
                    slideRefs.current[index] = node;
                  }}
                  onClick={() => {
                    if (!isActive && !dragRef.current.moved) {
                      scrollToSlide(index);
                    }
                  }}
                  style={{ scrollSnapAlign: "center", transformOrigin: "50% 14px" }}
                  className={`w-[68vw] max-w-[290px] shrink-0 snap-center transition-all duration-500 ease-out sm:w-[42vw] lg:w-[270px] xl:w-[290px] ${
                    isActive
                      ? "scale-100 opacity-100"
                      : "cursor-pointer scale-[0.86] opacity-55 hover:opacity-85"
                  }`}
                >
                  <div
                    key={
                      isActive
                        ? `${product.id}-sway-${swayCycle}`
                        : `${product.id}-idle`
                    }
                    className={
                      isActive && category !== "PANTS"
                        ? "slayy-pendulum-active flex flex-col items-center"
                        : "flex flex-col items-center"
                    }
                  >
                    {/* Garment Photo — real hanger hook inside image rides directly on the rail */}
                    <div className="flex h-[42vh] max-h-[340px] w-full items-start justify-center px-2 pb-1 lg:h-[42vh] lg:max-h-[330px]">
                      <img
                        src={product.imageUrl}
                        alt={product.name}
                        draggable={false}
                        className="h-full w-full object-contain object-top mix-blend-multiply select-none"
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Active Garment Detail & Quick Add Dock */}
      <div className="mx-auto mt-2 w-full max-w-xl shrink-0 px-1 sm:px-2">
        <div className="rounded-2xl border border-[#171717]/10 bg-white/85 px-4 py-2.5 shadow-sm backdrop-blur-sm">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <Link
                href={`/products/${activeProduct.slug}`}
                className="group inline-flex items-center gap-1.5 text-base font-semibold tracking-tight text-[#171717] hover:underline sm:text-lg"
              >
                <span className="truncate">{activeProduct.name}</span>
                <ArrowUpRight
                  className="h-4 w-4 shrink-0 text-[#171717]/50 transition group-hover:text-[#171717]"
                  aria-hidden="true"
                />
              </Link>
              <p className="line-clamp-1 text-xs text-[#171717]/65">
                {activeProduct.description}
              </p>
            </div>
            <p className="shrink-0 text-base font-semibold text-[#171717]">
              {formatPrice(activeProduct.priceCents)}
            </p>
          </div>

          {/* Quick Size Picker */}
          <div className="mt-2.5 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap gap-1.5">
              {activeProduct.variants.map((variant) => {
                const isOutOfStock = variant.stock === 0;
                const isSelected = activeVariantId === variant.id;
                return (
                  <button
                    key={variant.id}
                    type="button"
                    disabled={isOutOfStock}
                    title={isOutOfStock ? "Out of stock" : `Size ${variant.size}`}
                    aria-pressed={isSelected}
                    onClick={() =>
                      setSelectedSizesByProduct((prev) => ({
                        ...prev,
                        [activeProduct.id]: variant.id,
                      }))
                    }
                    className={`min-w-[2.3rem] rounded-full border px-2.5 py-1 text-xs font-semibold transition ${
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
              onClick={handleAddActive}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-[#171717] px-4 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#F8F7F4] transition hover:bg-[#171717]/90 disabled:cursor-not-allowed disabled:bg-[#171717]/25"
            >
              <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {activeVariant === undefined ? "Sold Out" : "Add to Bag"}
              </span>
            </button>
          </div>
        </div>

        {/* Rail Position Dots */}
        {products.length > 1 && (
          <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5">
            {products.map((product, index) => {
              const isCurrent = index === safeActiveIndex;
              return (
                <button
                  key={product.id}
                  type="button"
                  onClick={() => scrollToSlide(index)}
                  aria-label={`Select ${product.name}`}
                  aria-current={isCurrent ? "true" : undefined}
                  className={`h-1.5 rounded-full transition-all ${
                    isCurrent
                      ? "w-6 bg-[#171717]"
                      : "w-1.5 bg-[#171717]/20 hover:bg-[#171717]/45"
                  }`}
                />
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
