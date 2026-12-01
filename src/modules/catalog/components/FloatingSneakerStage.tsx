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
import type { ProductDto } from "../catalog.types";
import type { StageCartLineInput } from "./HangingRailStage";

export interface FloatingSneakerStageProps {
  products: ProductDto[];
  onAddToCart?: (line: StageCartLineInput) => void;
}

function formatCounter(index: number): string {
  return String(index + 1).padStart(2, "0");
}

export function FloatingSneakerStage({
  products,
  onAddToCart,
}: FloatingSneakerStageProps) {
  const { addItem, setIsOpen } = useCart();

  const [activeIndex, setActiveIndex] = useState<number>(0);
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
    const container = trackRef.current;
    if (container !== null) {
      container.scrollLeft = 0;
    }
  }, [products.length]);

  const safeActiveIndex =
    products.length > 0 ? Math.min(activeIndex, products.length - 1) : 0;
  const activeSneaker = products[safeActiveIndex] ?? null;

  const activeVariantId = useMemo(() => {
    if (activeSneaker === null) {
      return "";
    }
    const stored = selectedSizesByProduct[activeSneaker.id];
    if (
      stored !== undefined &&
      activeSneaker.variants.some((v) => v.id === stored && v.stock > 0)
    ) {
      return stored;
    }
    const firstAvailable = activeSneaker.variants.find((v) => v.stock > 0);
    return firstAvailable?.id ?? "";
  }, [activeSneaker, selectedSizesByProduct]);

  const activeVariant = useMemo(() => {
    if (activeSneaker === null) {
      return undefined;
    }
    return activeSneaker.variants.find(
      (variant) => variant.id === activeVariantId && variant.stock > 0
    );
  }, [activeSneaker, activeVariantId]);

  const scrollToSneaker = useCallback(
    (targetIndex: number) => {
      if (products.length === 0) {
        return;
      }
      const bounded = Math.max(0, Math.min(products.length - 1, targetIndex));
      setActiveIndex(bounded);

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

      setActiveIndex((prev) => (prev === closest ? prev : closest));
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
    if (activeSneaker === null || activeVariant === undefined) {
      return;
    }
    const line: StageCartLineInput = {
      variantId: activeVariant.id,
      productId: activeSneaker.id,
      name: activeSneaker.name,
      imageUrl: activeSneaker.imageUrl,
      size: activeVariant.size,
      unitPriceCents: activeSneaker.priceCents,
      quantity: 1,
    };
    addItem(line);
    setIsOpen(true);
    if (onAddToCart !== undefined) {
      onAddToCart(line);
    }
  };

  if (products.length === 0 || activeSneaker === null) {
    return null;
  }

  return (
    <section
      data-testid="floating-sneaker-stage"
      aria-label="Floating sneaker interactive stage"
      className="relative flex flex-col justify-between overflow-x-clip rounded-[1.75rem] border border-[#171717]/10 bg-[#F8F7F4] p-3 text-[#171717] sm:p-4 lg:h-full lg:min-h-0 lg:flex-1 lg:px-6 lg:py-3"
    >
      <style>{`
        @keyframes slayySneakerFloat {
          0%, 100% {
            transform: translateY(0px) rotate(-6deg);
          }
          50% {
            transform: translateY(-10px) rotate(-3.5deg);
          }
        }
        @keyframes slayyShadowPulse {
          0%, 100% {
            transform: scaleX(1) scaleY(1);
            opacity: 0.24;
          }
          50% {
            transform: scaleX(0.84) scaleY(0.84);
            opacity: 0.13;
          }
        }
        .slayy-sneaker-float {
          animation: slayySneakerFloat 3.4s ease-in-out infinite;
        }
        .slayy-shadow-pulse {
          animation: slayyShadowPulse 3.4s ease-in-out infinite;
        }
        .slayy-sneaker-scroll::-webkit-scrollbar {
          display: none;
        }
        .slayy-sneaker-scroll {
          -ms-overflow-style: none;
          scrollbar-width: none;
        }
      `}</style>

      {/* Top Metadata Strip */}
      <div className="flex shrink-0 items-center justify-between px-1 sm:px-2">
        <div className="flex items-baseline gap-3">
          <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-[#171717]/45">
            Swipe The Stage · Floating Sneakers
          </p>
          <p className="font-mono text-xs text-[#171717]/60">
            {formatCounter(safeActiveIndex)} / {formatCounter(products.length - 1)}
          </p>
        </div>

        {products.length > 1 && (
          <div className="hidden items-center gap-1.5 sm:flex">
            <button
              type="button"
              onClick={() => scrollToSneaker(safeActiveIndex - 1)}
              disabled={safeActiveIndex === 0}
              aria-label="Previous sneaker"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-[#171717]/15 bg-white/80 text-[#171717] transition hover:bg-[#171717] hover:text-[#F8F7F4] disabled:cursor-not-allowed disabled:opacity-30"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => scrollToSneaker(safeActiveIndex + 1)}
              disabled={safeActiveIndex === products.length - 1}
              aria-label="Next sneaker"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-[#171717]/15 bg-white/80 text-[#171717] transition hover:bg-[#171717] hover:text-[#F8F7F4] disabled:cursor-not-allowed disabled:opacity-30"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      {/* Horizontal Swipeable Floating Platform */}
      <div className="flex min-h-0 flex-1 items-center">
        <div
          ref={trackRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishDrag}
          onPointerCancel={finishDrag}
          onKeyDown={(event) => {
            if (event.key === "ArrowRight") {
              scrollToSneaker(safeActiveIndex + 1);
            } else if (event.key === "ArrowLeft") {
              scrollToSneaker(safeActiveIndex - 1);
            }
          }}
          tabIndex={0}
          aria-label="Floating sneakers carousel"
          style={{ scrollSnapType: "x mandatory" }}
          className={`slayy-sneaker-scroll flex w-full snap-x snap-mandatory items-center overflow-x-auto px-[6vw] py-1 outline-none sm:px-[14vw] lg:px-[22%] ${
            isDragging ? "cursor-grabbing select-none" : "cursor-grab"
          }`}
        >
          {products.map((sneaker, index) => {
            const isActive = index === safeActiveIndex;

            return (
              <div
                key={sneaker.id}
                ref={(node) => {
                  slideRefs.current[index] = node;
                }}
                onClick={() => {
                  if (!isActive && !dragRef.current.moved) {
                    scrollToSneaker(index);
                  }
                }}
                style={{ scrollSnapAlign: "center" }}
                className={`flex w-[84vw] max-w-[480px] shrink-0 snap-center flex-col items-center justify-center px-4 py-2 transition-all duration-500 ease-out sm:w-[66vw] lg:w-[56%] lg:py-1 ${
                  isActive
                    ? "scale-100 opacity-100"
                    : "cursor-pointer scale-[0.84] opacity-40 hover:opacity-70"
                }`}
              >
                <div className="relative flex h-44 w-full items-center justify-center sm:h-52 lg:h-[32vh] lg:max-h-[260px]">
                  <img
                    src={sneaker.imageUrl}
                    alt={sneaker.name}
                    draggable={false}
                    className={`max-h-full max-w-[88%] object-contain mix-blend-multiply select-none transition-transform duration-500 ${
                      isActive ? "slayy-sneaker-float" : "rotate-0"
                    }`}
                  />
                </div>

                {/* Dynamic Pulsing Ground Shadow */}
                <div
                  aria-hidden="true"
                  className={`mt-1 h-4 w-44 rounded-[100%] bg-[#171717] blur-md sm:w-56 ${
                    isActive ? "slayy-shadow-pulse" : "opacity-10"
                  }`}
                />
              </div>
            );
          })}
        </div>
      </div>

      {/* Synced Thumbnail Strip */}
      {products.length > 1 && (
        <div className="mx-auto mt-1 flex max-w-2xl shrink-0 items-center justify-center gap-2 overflow-x-auto px-2 py-0.5">
          {products.map((sneaker, index) => {
            const isCurrent = index === safeActiveIndex;
            return (
              <button
                key={sneaker.id}
                type="button"
                onClick={() => scrollToSneaker(index)}
                aria-label={`View ${sneaker.name}`}
                aria-current={isCurrent ? "true" : undefined}
                className={`flex h-11 w-14 shrink-0 items-center justify-center rounded-xl border bg-[#F8F7F4] p-1 transition sm:h-12 sm:w-16 ${
                  isCurrent
                    ? "border-[#171717] ring-1 ring-[#171717]"
                    : "border-[#171717]/15 opacity-55 hover:opacity-90"
                }`}
              >
                <img
                  src={sneaker.imageUrl}
                  alt={sneaker.name}
                  className="h-full w-full object-contain mix-blend-multiply"
                />
              </button>
            );
          })}
        </div>
      )}

      {/* Active Sneaker Purchase Dock */}
      <div className="mx-auto mt-2 w-full max-w-xl shrink-0 px-1 sm:px-2">
        <div className="rounded-2xl border border-[#171717]/10 bg-white/85 px-4 py-2.5 shadow-sm backdrop-blur-sm">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <Link
                href={`/products/${activeSneaker.slug}`}
                className="group inline-flex items-center gap-1.5 text-base font-semibold tracking-tight text-[#171717] hover:underline sm:text-lg"
              >
                <span className="truncate">{activeSneaker.name}</span>
                <ArrowUpRight
                  className="h-4 w-4 shrink-0 text-[#171717]/50 transition group-hover:text-[#171717]"
                  aria-hidden="true"
                />
              </Link>
              <p className="line-clamp-1 text-xs text-[#171717]/65">
                {activeSneaker.description}
              </p>
            </div>
            <p className="shrink-0 text-base font-semibold text-[#171717]">
              {formatPrice(activeSneaker.priceCents)}
            </p>
          </div>

          <div className="mt-2.5 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap gap-1.5">
              {activeSneaker.variants.map((variant) => {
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
                        [activeSneaker.id]: variant.id,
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
      </div>
    </section>
  );
}
