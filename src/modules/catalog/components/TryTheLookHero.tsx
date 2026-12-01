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
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Plus,
  RefreshCw,
  ShoppingBag,
  Sparkles,
  X,
} from "lucide-react";
import { formatPrice } from "@/lib/format";
import { useCart } from "@/modules/cart/CartProvider";
import type { LookDto, LookItemDto, LooksApiResponse } from "../catalog.types";
import { LookBundleModal } from "./LookBundleModal";

export interface TryTheLookHeroProps {
  initialLooks?: LookDto[];
  initialError?: string | null;
}

type FetchState = "loading" | "error" | "ready";

function clampPercent(value: number): number {
  if (Number.isNaN(value)) {
    return 50;
  }
  return Math.min(96, Math.max(4, value));
}

function formatIndex(index: number): string {
  return String(index + 1).padStart(2, "0");
}

function isLooksApiResponse(value: unknown): value is LooksApiResponse {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  if (!("looks" in value)) {
    return false;
  }
  return Array.isArray(value.looks);
}

interface LookPieceCardProps {
  item: LookItemDto;
  isHighlighted: boolean;
  onHighlight: (itemId: string | null) => void;
  onAddPiece: (item: LookItemDto, variantId: string, size: string) => void;
}

function LookPieceCard({
  item,
  isHighlighted,
  onHighlight,
  onAddPiece,
}: LookPieceCardProps) {
  const firstAvailable = useMemo(
    () => item.product.variants.find((variant) => variant.stock > 0),
    [item.product.variants]
  );
  const [selectedVariantId, setSelectedVariantId] = useState<string>(
    firstAvailable?.id ?? ""
  );

  useEffect(() => {
    setSelectedVariantId(firstAvailable?.id ?? "");
  }, [firstAvailable]);

  const selectedVariant = item.product.variants.find(
    (variant) => variant.id === selectedVariantId && variant.stock > 0
  );

  return (
    <div
      id={`look-piece-${item.id}`}
      onMouseEnter={() => onHighlight(item.id)}
      onMouseLeave={() => onHighlight(null)}
      className={`rounded-2xl border p-3.5 transition-all duration-200 ${
        isHighlighted
          ? "border-[#171717] bg-white shadow-sm"
          : "border-[#171717]/10 bg-white/75 hover:border-[#171717]/30"
      }`}
    >
      <div className="flex items-center gap-3.5">
        <Link
          href={`/products/${item.product.slug}`}
          className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[#F8F7F4] p-2 transition hover:scale-[1.03]"
        >
          <img
            src={item.product.imageUrl}
            alt={item.product.name}
            className="h-full w-full object-contain mix-blend-multiply"
          />
        </Link>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-medium uppercase tracking-[0.18em] text-[#171717]/50">
              {item.product.category}
            </span>
            <Link
              href={`/products/${item.product.slug}`}
              className="text-[11px] font-medium text-[#171717]/65 underline-offset-4 hover:text-[#171717] hover:underline"
            >
              Details
            </Link>
          </div>
          <Link
            href={`/products/${item.product.slug}`}
            className="mt-0.5 block truncate text-sm font-semibold text-[#171717] hover:underline"
          >
            {item.product.name}
          </Link>
          <p className="mt-0.5 text-sm font-medium text-[#171717]/85">
            {formatPrice(item.product.priceCents)}
          </p>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {item.product.variants.map((variant) => {
            const outOfStock = variant.stock === 0;
            const isSelected = selectedVariantId === variant.id;
            return (
              <button
                key={variant.id}
                type="button"
                disabled={outOfStock}
                onClick={() => setSelectedVariantId(variant.id)}
                aria-pressed={isSelected}
                aria-label={`${item.product.name} size ${variant.size}${
                  outOfStock ? " out of stock" : ""
                }`}
                className={`min-w-[2.1rem] rounded-full border px-2 py-1 text-[11px] font-medium transition ${
                  outOfStock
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
          disabled={selectedVariant === undefined}
          onClick={() => {
            if (selectedVariant !== undefined) {
              onAddPiece(item, selectedVariant.id, selectedVariant.size);
            }
          }}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#171717] px-3.5 py-1.5 text-xs font-medium text-[#F8F7F4] transition hover:bg-[#171717]/85 disabled:cursor-not-allowed disabled:bg-[#171717]/25"
        >
          <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{selectedVariant === undefined ? "Sold Out" : "Add"}</span>
        </button>
      </div>
    </div>
  );
}

export function TryTheLookHero({
  initialLooks,
  initialError = null,
}: TryTheLookHeroProps) {
  const { addItem, setIsOpen } = useCart();

  const [looks, setLooks] = useState<LookDto[]>(initialLooks ?? []);
  const [status, setStatus] = useState<FetchState>(() => {
    if (initialError !== null) {
      return "error";
    }
    if (initialLooks !== undefined) {
      return "ready";
    }
    return "loading";
  });
  const [errorMessage, setErrorMessage] = useState<string | null>(initialError);

  const [activeIndex, setActiveIndex] = useState<number>(0);
  const [highlightedItemId, setHighlightedItemId] = useState<string | null>(
    null
  );
  const [isBundleModalOpen, setIsBundleModalOpen] = useState<boolean>(false);
  const [isMobileSheetOpen, setIsMobileSheetOpen] = useState<boolean>(false);
  const [sheetDragOffsetY, setSheetDragOffsetY] = useState<number>(0);
  const [isDraggingTrack, setIsDraggingTrack] = useState<boolean>(false);

  const trackRef = useRef<HTMLDivElement | null>(null);
  const slideRefs = useRef<Array<HTMLDivElement | null>>([]);
  const dragStateRef = useRef<{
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
  const sheetDragStartYRef = useRef<number | null>(null);

  const fetchLooks = useCallback(async () => {
    setStatus("loading");
    setErrorMessage(null);
    try {
      const response = await fetch("/api/looks", { cache: "no-store" });
      if (!response.ok) {
        throw new Error(`Unable to load looks (${response.status})`);
      }
      const data: unknown = await response.json();
      if (!isLooksApiResponse(data)) {
        throw new Error("Received unexpected lookbook response format.");
      }
      setLooks(data.looks);
      setActiveIndex(0);
      setStatus("ready");
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Something went wrong while loading the lookbook.";
      setErrorMessage(message);
      setStatus("error");
    }
  }, []);

  useEffect(() => {
    if (initialLooks === undefined && initialError === null) {
      void fetchLooks();
    }
  }, [fetchLooks, initialError, initialLooks]);

  const activeLook = looks[activeIndex] ?? null;

  const activeBundleSummary = useMemo(() => {
    if (activeLook === null) {
      return { subtotalCents: 0, totalCents: 0 };
    }
    const subtotalCents = activeLook.items.reduce(
      (sum, item) => sum + item.product.priceCents,
      0
    );
    const discountCents = Math.round(
      (subtotalCents * activeLook.bundleDiscountPct) / 100
    );
    return {
      subtotalCents,
      totalCents: Math.max(0, subtotalCents - discountCents),
    };
  }, [activeLook]);

  const scrollToLook = useCallback(
    (targetIndex: number) => {
      const bounded = Math.max(0, Math.min(looks.length - 1, targetIndex));
      setActiveIndex(bounded);
      setHighlightedItemId(null);

      const container = trackRef.current;
      const slide = slideRefs.current[bounded];
      if (container !== null && slide !== null && slide !== undefined) {
        const targetScrollLeft =
          slide.offsetLeft - (container.clientWidth - slide.clientWidth) / 2;
        container.scrollTo({
          left: Math.max(0, targetScrollLeft),
          behavior: "smooth",
        });
      }
    },
    [looks.length]
  );

  useEffect(() => {
    const container = trackRef.current;
    if (container === null || looks.length === 0) {
      return;
    }

    let frameId = 0;

    const updateClosestSlide = () => {
      const containerCenter = container.scrollLeft + container.clientWidth / 2;
      let closestIndex = 0;
      let smallestDistance = Number.POSITIVE_INFINITY;

      for (let i = 0; i < looks.length; i += 1) {
        const slide = slideRefs.current[i];
        if (slide === null || slide === undefined) {
          continue;
        }
        const slideCenter = slide.offsetLeft + slide.clientWidth / 2;
        const distance = Math.abs(containerCenter - slideCenter);
        if (distance < smallestDistance) {
          smallestDistance = distance;
          closestIndex = i;
        }
      }

      setActiveIndex((prev) => (prev === closestIndex ? prev : closestIndex));
    };

    const handleScroll = () => {
      if (frameId !== 0) {
        cancelAnimationFrame(frameId);
      }
      frameId = requestAnimationFrame(updateClosestSlide);
    };

    container.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      container.removeEventListener("scroll", handleScroll);
      if (frameId !== 0) {
        cancelAnimationFrame(frameId);
      }
    };
  }, [looks.length]);

  const handleTrackPointerDown = (
    event: PointerEvent<HTMLDivElement>
  ) => {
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

    dragStateRef.current = {
      active: true,
      pointerId: event.pointerId,
      startX: event.clientX,
      startScrollLeft: container.scrollLeft,
      moved: false,
    };
    setIsDraggingTrack(true);
    container.setPointerCapture(event.pointerId);
  };

  const handleTrackPointerMove = (
    event: PointerEvent<HTMLDivElement>
  ) => {
    if (!dragStateRef.current.active) {
      return;
    }
    const container = trackRef.current;
    if (container === null) {
      return;
    }
    const deltaX = event.clientX - dragStateRef.current.startX;
    if (Math.abs(deltaX) > 4) {
      dragStateRef.current.moved = true;
    }
    container.scrollLeft = dragStateRef.current.startScrollLeft - deltaX;
  };

  const finishTrackDrag = (event: PointerEvent<HTMLDivElement>) => {
    if (!dragStateRef.current.active) {
      return;
    }
    const container = trackRef.current;
    if (
      container !== null &&
      container.hasPointerCapture(dragStateRef.current.pointerId)
    ) {
      container.releasePointerCapture(dragStateRef.current.pointerId);
    }
    dragStateRef.current.active = false;
    setIsDraggingTrack(false);

    if (dragStateRef.current.moved) {
      event.preventDefault();
    }
  };

  const handlePinClick = (itemId: string) => {
    setHighlightedItemId(itemId);
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      setIsMobileSheetOpen(true);
    }
    requestAnimationFrame(() => {
      const card = document.getElementById(`look-piece-${itemId}`);
      if (card !== null) {
        card.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }
    });
  };

  const handleAddSinglePiece = (
    item: LookItemDto,
    variantId: string,
    size: string
  ) => {
    addItem({
      variantId,
      productId: item.product.id,
      name: item.product.name,
      imageUrl: item.product.imageUrl,
      size,
      unitPriceCents: item.product.priceCents,
      quantity: 1,
    });
    setIsOpen(true);
  };

  const handleSheetPointerDown = (
    event: PointerEvent<HTMLDivElement>
  ) => {
    sheetDragStartYRef.current = event.clientY;
    setSheetDragOffsetY(0);
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handleSheetPointerMove = (
    event: PointerEvent<HTMLDivElement>
  ) => {
    if (sheetDragStartYRef.current === null) {
      return;
    }
    const deltaY = event.clientY - sheetDragStartYRef.current;
    setSheetDragOffsetY(Math.max(0, deltaY));
  };

  const handleSheetPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    if (sheetDragStartYRef.current === null) {
      return;
    }
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    if (sheetDragOffsetY > 75) {
      setIsMobileSheetOpen(false);
    }
    sheetDragStartYRef.current = null;
    setSheetDragOffsetY(0);
  };

  if (status === "loading") {
    return (
      <section className="min-h-[calc(100dvh-4rem)] bg-[#F8F7F4] px-4 py-8 text-[#171717] sm:px-6 lg:px-10">
        <div className="mx-auto max-w-7xl animate-pulse">
          <div className="flex items-center justify-between">
            <div className="h-4 w-36 rounded-full bg-[#171717]/10" />
            <div className="h-9 w-32 rounded-full bg-[#171717]/10" />
          </div>
          <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_380px]">
            <div className="h-[62dvh] rounded-3xl bg-[#171717]/8" />
            <div className="hidden space-y-4 lg:block">
              <div className="h-28 rounded-2xl bg-[#171717]/8" />
              <div className="h-28 rounded-2xl bg-[#171717]/8" />
              <div className="h-28 rounded-2xl bg-[#171717]/8" />
            </div>
          </div>
        </div>
      </section>
    );
  }

  if (status === "error") {
    return (
      <section className="flex min-h-[70dvh] items-center justify-center bg-[#F8F7F4] px-4 py-12 text-[#171717]">
        <div className="w-full max-w-md rounded-3xl border border-[#171717]/12 bg-white p-8 text-center shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#171717]/50">
            SLAYY Lookbook
          </p>
          <h1 className="mt-2 text-xl font-semibold">
            Could not load the looks
          </h1>
          <p className="mt-2 text-sm text-[#171717]/65">
            {errorMessage ?? "Please check your connection and try again."}
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => void fetchLooks()}
              className="inline-flex items-center gap-2 rounded-full bg-[#171717] px-5 py-2.5 text-sm font-medium text-[#F8F7F4] transition hover:bg-[#171717]/90"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              <span>Retry</span>
            </button>
            <Link
              href="/shop"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#171717]/20 px-5 py-2.5 text-sm font-medium text-[#171717] transition hover:border-[#171717]"
            >
              <span>Browse Shop</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>
    );
  }

  if (looks.length === 0 || activeLook === null) {
    return (
      <section className="flex min-h-[70dvh] items-center justify-center bg-[#F8F7F4] px-4 py-12 text-[#171717]">
        <div className="w-full max-w-md rounded-3xl border border-[#171717]/12 bg-white p-8 text-center shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#171717]/50">
            SLAYY Studio
          </p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight">
            New looks dropping soon
          </h1>
          <p className="mt-2 text-sm text-[#171717]/65">
            Our curated Try the Look outfits are being styled. Explore all
            individual studio pieces in the meantime.
          </p>
          <Link
            href="/shop"
            className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#171717] px-6 py-3 text-sm font-medium text-[#F8F7F4] transition hover:bg-[#171717]/90"
          >
            <span>Explore the Shop</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section className="relative min-h-[calc(100dvh-4rem)] overflow-x-clip bg-[#F8F7F4] pb-24 text-[#171717] lg:pb-12">
      <style>{`
        @keyframes slayyPinPulse {
          0% {
            transform: scale(1);
            opacity: 0.7;
          }
          70% {
            transform: scale(2.15);
            opacity: 0;
          }
          100% {
            transform: scale(2.15);
            opacity: 0;
          }
        }
        .slayy-pin-pulse {
          animation: slayyPinPulse 2.2s cubic-bezier(0.22, 1, 0.36, 1) infinite;
        }
        .slayy-no-scrollbar::-webkit-scrollbar {
          display: none;
        }
        .slayy-no-scrollbar {
          -ms-overflow-style: none;
          scrollbar-width: none;
        }
      `}</style>

      {/* Top Editorial Bar */}
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-end justify-between gap-4 px-4 pt-6 sm:px-6 lg:px-10 lg:pt-8">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.26em] text-[#171717]/50">
            SLAYY · Try The Look
          </p>
          <div className="mt-1.5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
              {activeLook.title}
            </h1>
            <span className="font-mono text-xs text-[#171717]/50">
              {formatIndex(activeIndex)} / {formatIndex(looks.length - 1)}
            </span>
          </div>
          {activeLook.subtitle !== null && activeLook.subtitle.length > 0 && (
            <p className="mt-1 text-sm text-[#171717]/65">
              {activeLook.subtitle}
            </p>
          )}
        </div>

        <div className="flex items-center gap-2.5">
          <Link
            href="/shop"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#171717]/20 bg-white/80 px-4 py-2 text-xs font-medium uppercase tracking-[0.14em] text-[#171717] transition hover:border-[#171717] hover:bg-[#171717] hover:text-[#F8F7F4]"
          >
            <span>Shop All Pieces</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>

      {/* Main Split: Carousel + Desktop Sticky Right Panel */}
      <div className="mx-auto mt-6 grid max-w-[1440px] grid-cols-1 items-start gap-8 px-0 lg:grid-cols-[minmax(0,1fr)_390px] lg:px-10">
        {/* Carousel Column */}
        <div className="relative min-w-0">
          {/* Desktop Prev / Next Controls */}
          {looks.length > 1 && (
            <div className="pointer-events-none absolute inset-x-4 top-1/2 z-20 hidden -translate-y-1/2 justify-between md:flex">
              <button
                type="button"
                onClick={() => scrollToLook(activeIndex - 1)}
                disabled={activeIndex === 0}
                aria-label="Previous look"
                className="pointer-events-auto flex h-11 w-11 items-center justify-center rounded-full border border-[#171717]/15 bg-[#F8F7F4]/90 text-[#171717] shadow-sm backdrop-blur-sm transition hover:bg-[#171717] hover:text-[#F8F7F4] disabled:cursor-not-allowed disabled:opacity-30"
              >
                <ChevronLeft className="h-5 w-5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => scrollToLook(activeIndex + 1)}
                disabled={activeIndex === looks.length - 1}
                aria-label="Next look"
                className="pointer-events-auto flex h-11 w-11 items-center justify-center rounded-full border border-[#171717]/15 bg-[#F8F7F4]/90 text-[#171717] shadow-sm backdrop-blur-sm transition hover:bg-[#171717] hover:text-[#F8F7F4] disabled:cursor-not-allowed disabled:opacity-30"
              >
                <ChevronRight className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
          )}

          {/* Horizontal Scroll-Snap Lineup */}
          <div
            ref={trackRef}
            onPointerDown={handleTrackPointerDown}
            onPointerMove={handleTrackPointerMove}
            onPointerUp={finishTrackDrag}
            onPointerCancel={finishTrackDrag}
            onKeyDown={(event) => {
              if (event.key === "ArrowRight") {
                scrollToLook(activeIndex + 1);
              } else if (event.key === "ArrowLeft") {
                scrollToLook(activeIndex - 1);
              }
            }}
            tabIndex={0}
            aria-label="Try the Look outfits carousel"
            style={{ scrollSnapType: "x mandatory" }}
            className={`slayy-no-scrollbar flex snap-x snap-mandatory items-center gap-4 overflow-x-auto px-[7vw] py-3 outline-none sm:gap-6 sm:px-[14vw] lg:px-[11%] ${
              isDraggingTrack ? "cursor-grabbing select-none" : "cursor-grab"
            }`}
          >
            {looks.map((look, index) => {
              const isActive = index === activeIndex;

              return (
                <div
                  key={look.id}
                  ref={(node) => {
                    slideRefs.current[index] = node;
                  }}
                  onClick={() => {
                    if (!isActive && !dragStateRef.current.moved) {
                      scrollToLook(index);
                    }
                  }}
                  style={{ scrollSnapAlign: "center" }}
                  className={`relative w-[84vw] max-w-[460px] shrink-0 snap-center transition-all duration-500 ease-out sm:w-[68vw] lg:w-[74%] ${
                    isActive
                      ? "scale-100 opacity-100"
                      : "cursor-pointer scale-[0.88] opacity-50 hover:opacity-75"
                  }`}
                >
                  <div className="relative aspect-[3/4] w-full overflow-hidden rounded-[2rem] bg-[#ECEAE4] shadow-[0_24px_60px_-24px_rgba(23,23,23,0.22)]">
                    <img
                      src={look.modelImageUrl}
                      alt={look.title}
                      draggable={false}
                      className="h-full w-full object-cover object-top select-none"
                    />

                    {/* Subtle gradient vignette for top/bottom legibility */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#171717]/45 via-[#171717]/10 to-transparent"
                    />

                    {/* Bundle badge */}
                    <div className="pointer-events-none absolute left-4 top-4 inline-flex items-center gap-1.5 rounded-full bg-[#F8F7F4]/90 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#171717] backdrop-blur-sm">
                      <span>{formatIndex(index)}</span>
                      <span className="text-[#171717]/35">·</span>
                      <span>Save {look.bundleDiscountPct}%</span>
                    </div>

                    {/* Interactive Pulsing Pins on Active Look */}
                    {isActive &&
                      look.items.map((item) => {
                        const isPinHighlighted = highlightedItemId === item.id;
                        const pinLeft = `${clampPercent(item.pinX)}%`;
                        const pinTop = `${clampPercent(item.pinY)}%`;

                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={(event) => {
                              event.stopPropagation();
                              handlePinClick(item.id);
                            }}
                            onMouseEnter={() => setHighlightedItemId(item.id)}
                            onMouseLeave={() => setHighlightedItemId(null)}
                            style={{ left: pinLeft, top: pinTop }}
                            aria-label={`View ${item.product.name} (${formatPrice(item.product.priceCents)})`}
                            className="group absolute z-10 -translate-x-1/2 -translate-y-1/2 focus:outline-none"
                          >
                            <span
                              aria-hidden="true"
                              className="slayy-pin-pulse absolute inset-0 rounded-full bg-[#F8F7F4]"
                            />
                            <span
                              className={`relative flex items-center gap-1 rounded-full border px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] shadow-lg transition-all duration-200 ${
                                isPinHighlighted
                                  ? "scale-110 border-[#F8F7F4] bg-[#171717] text-[#F8F7F4]"
                                  : "border-[#171717]/15 bg-[#F8F7F4]/95 text-[#171717] group-hover:scale-105 group-hover:bg-[#171717] group-hover:text-[#F8F7F4]"
                              }`}
                            >
                              <Plus
                                className="h-3 w-3 shrink-0"
                                aria-hidden="true"
                              />
                              <span className="hidden sm:inline">VIEW</span>
                            </span>
                          </button>
                        );
                      })}

                    {/* Slide caption inside image bottom */}
                    <div className="pointer-events-none absolute inset-x-4 bottom-4 flex items-end justify-between gap-2 text-[#F8F7F4]">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold">
                          {look.title}
                        </p>
                        <p className="text-xs text-[#F8F7F4]/80">
                          {look.items.length}{" "}
                          {look.items.length === 1 ? "piece" : "pieces"} · Tap +
                          to shop
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Bottom Index Indicator Bar (01 .. 0N) */}
          <div className="mt-4 flex items-center justify-center gap-2 px-4">
            {looks.map((look, index) => {
              const isActive = index === activeIndex;
              return (
                <button
                  key={look.id}
                  type="button"
                  onClick={() => scrollToLook(index)}
                  aria-label={`Go to look ${formatIndex(index)}: ${look.title}`}
                  aria-current={isActive ? "true" : undefined}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-mono text-xs transition-all ${
                    isActive
                      ? "bg-[#171717] font-semibold text-[#F8F7F4]"
                      : "bg-[#171717]/8 text-[#171717]/60 hover:bg-[#171717]/15 hover:text-[#171717]"
                  }`}
                >
                  <span>{formatIndex(index)}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Desktop Sticky Right Panel ("In this look") */}
        <aside className="sticky top-24 hidden flex-col rounded-3xl border border-[#171717]/10 bg-white/60 p-5 backdrop-blur-sm lg:flex">
          <div className="flex items-center justify-between border-b border-[#171717]/10 pb-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#171717]/50">
                In This Look
              </p>
              <p className="mt-0.5 text-sm font-medium text-[#171717]">
                {activeLook.items.length}{" "}
                {activeLook.items.length === 1
                  ? "curated piece"
                  : "curated pieces"}
              </p>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#171717] px-2.5 py-1 text-[11px] font-medium text-[#F8F7F4]">
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              <span>Save {activeLook.bundleDiscountPct}%</span>
            </span>
          </div>

          <div className="mt-4 max-h-[50dvh] space-y-3 overflow-y-auto pr-1">
            {activeLook.items.length === 0 && (
              <p className="rounded-2xl border border-[#171717]/10 bg-[#F8F7F4] p-4 text-center text-sm text-[#171717]/60">
                No pieces attached to this look yet.
              </p>
            )}

            {activeLook.items.map((item) => (
              <LookPieceCard
                key={item.id}
                item={item}
                isHighlighted={highlightedItemId === item.id}
                onHighlight={setHighlightedItemId}
                onAddPiece={handleAddSinglePiece}
              />
            ))}
          </div>

          {activeLook.items.length > 0 && (
            <div className="mt-5 border-t border-[#171717]/10 pt-4">
              <div className="flex items-baseline justify-between text-sm">
                <span className="text-[#171717]/65">Complete look bundle</span>
                <div className="flex items-baseline gap-2">
                  <span className="text-xs text-[#171717]/45 line-through">
                    {formatPrice(activeBundleSummary.subtotalCents)}
                  </span>
                  <span className="text-base font-semibold text-[#171717]">
                    {formatPrice(activeBundleSummary.totalCents)}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsBundleModalOpen(true)}
                className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#171717] px-5 py-3.5 text-sm font-semibold text-[#F8F7F4] transition hover:bg-[#171717]/90"
              >
                <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                <span>
                  Complete the Look (Save {activeLook.bundleDiscountPct}%)
                </span>
              </button>
            </div>
          )}
        </aside>
      </div>

      {/* Mobile Persistent Bottom Bar (< 1024px) */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[#171717]/12 bg-[#F8F7F4]/95 px-4 py-3 shadow-[0_-8px_30px_rgba(23,23,23,0.08)] backdrop-blur-md lg:hidden">
        <div className="mx-auto flex max-w-xl items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setIsMobileSheetOpen(true)}
            className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#171717]/8 text-[#171717]">
              <ChevronUp className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-xs font-semibold uppercase tracking-[0.14em] text-[#171717]">
                In this look ({activeLook.items.length})
              </span>
              <span className="block truncate text-xs text-[#171717]/65">
                Bundle {formatPrice(activeBundleSummary.totalCents)} · Save{" "}
                {activeLook.bundleDiscountPct}%
              </span>
            </span>
          </button>

          {activeLook.items.length > 0 && (
            <button
              type="button"
              onClick={() => setIsBundleModalOpen(true)}
              className="shrink-0 rounded-full bg-[#171717] px-4 py-2.5 text-xs font-semibold text-[#F8F7F4] transition hover:bg-[#171717]/90"
            >
              Shop Full Look
            </button>
          )}
        </div>
      </div>

      {/* Mobile Draggable Bottom Sheet (< 1024px) */}
      {isMobileSheetOpen && (
        <div
          className="fixed inset-0 z-40 flex items-end bg-[#171717]/45 backdrop-blur-[1px] lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="In this look pieces"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              setIsMobileSheetOpen(false);
            }
          }}
        >
          <div
            style={{
              transform: `translateY(${sheetDragOffsetY}px)`,
            }}
            className="flex max-h-[82dvh] w-full flex-col rounded-t-3xl bg-[#F8F7F4] shadow-2xl transition-transform duration-150"
          >
            {/* Drag Handle */}
            <div
              onPointerDown={handleSheetPointerDown}
              onPointerMove={handleSheetPointerMove}
              onPointerUp={handleSheetPointerUp}
              onPointerCancel={handleSheetPointerUp}
              className="flex cursor-grab touch-none flex-col items-center px-4 pb-2 pt-3 active:cursor-grabbing"
            >
              <span
                aria-hidden="true"
                className="h-1.5 w-12 rounded-full bg-[#171717]/20"
              />
            </div>

            <div className="flex items-center justify-between border-b border-[#171717]/10 px-5 pb-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#171717]/50">
                  In This Look
                </p>
                <p className="text-base font-semibold text-[#171717]">
                  {activeLook.title}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsMobileSheetOpen(false)}
                aria-label="Close In This Look sheet"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-[#171717]/15 text-[#171717]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4">
              {activeLook.items.length === 0 && (
                <p className="rounded-2xl border border-[#171717]/10 bg-white/70 p-5 text-center text-sm text-[#171717]/65">
                  No pieces linked to this look yet.
                </p>
              )}

              {activeLook.items.map((item) => (
                <LookPieceCard
                  key={item.id}
                  item={item}
                  isHighlighted={highlightedItemId === item.id}
                  onHighlight={setHighlightedItemId}
                  onAddPiece={handleAddSinglePiece}
                />
              ))}
            </div>

            {activeLook.items.length > 0 && (
              <div className="border-t border-[#171717]/10 bg-[#F8F7F4] px-5 py-4">
                <button
                  type="button"
                  onClick={() => {
                    setIsMobileSheetOpen(false);
                    setIsBundleModalOpen(true);
                  }}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#171717] px-5 py-3.5 text-sm font-semibold text-[#F8F7F4]"
                >
                  <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                  <span>
                    Add Full Look (Save {activeLook.bundleDiscountPct}%) ·{" "}
                    {formatPrice(activeBundleSummary.totalCents)}
                  </span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Full Look Size Picker Modal */}
      <LookBundleModal
        look={activeLook}
        isOpen={isBundleModalOpen}
        onClose={() => setIsBundleModalOpen(false)}
      />
    </section>
  );
}
