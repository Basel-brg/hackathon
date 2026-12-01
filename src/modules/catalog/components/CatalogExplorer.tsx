"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { LayoutGrid, RefreshCw, Sparkles } from "lucide-react";
import {
  CATEGORIES,
  type CatalogViewMode,
  type Category,
  type CategoryFilter,
  type ProductDto,
  type ProductsApiResponse,
} from "../catalog.types";
import { FloatingSneakerStage } from "./FloatingSneakerStage";
import {
  HangingRailStage,
  type StageCartLineInput,
} from "./HangingRailStage";
import { ProductGridView } from "./ProductGridView";

export interface CatalogExplorerProps {
  products?: ProductDto[];
  initialCategory?: CategoryFilter;
  initialView?: CatalogViewMode;
  initialError?: string | null;
  onAddToCart?: (line: StageCartLineInput) => void;
}

type LoadStatus = "loading" | "error" | "ready";

interface CategoryTab {
  value: CategoryFilter;
  label: string;
}

const CATEGORY_TABS: readonly CategoryTab[] = [
  { value: "ALL", label: "All" },
  { value: "HOODIE", label: "Hoodies" },
  { value: "TEE", label: "T-Shirts" },
  { value: "PANTS", label: "Pants" },
  { value: "SNEAKER", label: "Sneakers" },
] as const;

function isProductsApiResponse(value: unknown): value is ProductsApiResponse {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  if (!("products" in value)) {
    return false;
  }
  return Array.isArray(value.products);
}

function syncShopUrl(category: CategoryFilter, view: CatalogViewMode): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    const params = new URLSearchParams(window.location.search);
    if (category === "ALL") {
      params.delete("category");
    } else {
      params.set("category", category);
    }
    params.set("view", view);
    const query = params.toString();
    const nextUrl = query.length > 0 ? `?${query}` : window.location.pathname;
    window.history.replaceState(null, "", nextUrl);
  } catch {
    // Ignore history API restrictions in embedded/test environments
  }
}

export function CatalogExplorer({
  products: initialProducts,
  initialCategory = "ALL",
  initialView,
  initialError = null,
  onAddToCart,
}: CatalogExplorerProps) {
  const [products, setProducts] = useState<ProductDto[]>(initialProducts ?? []);
  const [status, setStatus] = useState<LoadStatus>(() => {
    if (initialError !== null) {
      return "error";
    }
    if (initialProducts !== undefined) {
      return "ready";
    }
    return "loading";
  });
  const [errorMessage, setErrorMessage] = useState<string | null>(initialError);

  const [selectedCategory, setSelectedCategory] =
    useState<CategoryFilter>(initialCategory);
  const [preferredView, setPreferredView] = useState<CatalogViewMode>(
    initialView ?? "stage"
  );

  const fetchCatalog = useCallback(async () => {
    setStatus("loading");
    setErrorMessage(null);
    try {
      const response = await fetch("/api/products", { cache: "no-store" });
      if (!response.ok) {
        throw new Error(`Unable to load products (${response.status})`);
      }
      const data: unknown = await response.json();
      if (!isProductsApiResponse(data)) {
        throw new Error("Received unexpected products response.");
      }
      setProducts(data.products);
      setStatus("ready");
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Something went wrong while loading the catalog.";
      setErrorMessage(message);
      setStatus("error");
    }
  }, []);

  useEffect(() => {
    if (initialProducts === undefined && initialError === null) {
      void fetchCatalog();
    }
  }, [fetchCatalog, initialError, initialProducts]);

  const countsByCategory = useMemo(() => {
    const counts: Record<CategoryFilter, number> = {
      ALL: products.length,
      HOODIE: 0,
      TEE: 0,
      PANTS: 0,
      SNEAKER: 0,
    };
    for (const product of products) {
      counts[product.category] += 1;
    }
    return counts;
  }, [products]);

  const filteredProducts = useMemo(() => {
    if (selectedCategory === "ALL") {
      return products;
    }
    return products.filter((product) => product.category === selectedCategory);
  }, [products, selectedCategory]);

  const effectiveView: CatalogViewMode =
    selectedCategory === "ALL" ? "grid" : preferredView;

  const handleSelectCategory = (category: CategoryFilter) => {
    setSelectedCategory(category);
    const nextView: CatalogViewMode =
      category === "ALL" ? "grid" : preferredView;
    syncShopUrl(category, nextView);
  };

  const handleSelectView = (view: CatalogViewMode) => {
    setPreferredView(view);
    if (view === "stage" && selectedCategory === "ALL") {
      const firstPopulatedCategory: Category =
        CATEGORIES.find((cat) => countsByCategory[cat] > 0) ?? "HOODIE";
      setSelectedCategory(firstPopulatedCategory);
      syncShopUrl(firstPopulatedCategory, "stage");
      return;
    }
    syncShopUrl(selectedCategory, view);
  };

  const isStageLockedViewport =
    status === "ready" &&
    filteredProducts.length > 0 &&
    effectiveView === "stage";

  return (
    <div
      className={`mx-auto max-w-[1440px] px-4 py-3 text-[#171717] sm:px-6 lg:px-8 ${
        isStageLockedViewport
          ? "lg:flex lg:h-[calc(100dvh-64px)] lg:flex-col lg:overflow-hidden lg:py-2.5"
          : "lg:py-4"
      }`}
    >
      {/* Compact Single-Row Desktop Header + Controls */}
      <div className="flex shrink-0 flex-col gap-2.5 border-b border-[#171717]/10 pb-2.5 lg:flex-row lg:items-center lg:justify-between lg:gap-4 lg:pb-2.5">
        <div className="flex items-center justify-between gap-3 lg:shrink-0">
          <div className="flex items-baseline gap-2.5">
            <h1 className="text-lg font-semibold tracking-tight sm:text-xl">
              Shop
            </h1>
            <span className="hidden text-[10px] font-semibold uppercase tracking-[0.22em] text-[#171717]/45 xl:inline">
              SLAYY · Studio
            </span>
          </div>

          {/* Mobile / Tablet Stage <-> Grid Toggle */}
          <div
            role="group"
            aria-label="Catalog display mode"
            className="inline-flex rounded-full border border-[#171717]/15 bg-white/80 p-0.5 lg:hidden"
          >
            <button
              type="button"
              onClick={() => handleSelectView("stage")}
              aria-pressed={effectiveView === "stage"}
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 text-[11px] font-semibold transition ${
                effectiveView === "stage"
                  ? "bg-[#171717] text-[#F8F7F4]"
                  : "text-[#171717]/70 hover:text-[#171717]"
              }`}
            >
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              <span>Stage</span>
            </button>
            <button
              type="button"
              onClick={() => handleSelectView("grid")}
              aria-pressed={effectiveView === "grid"}
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 text-[11px] font-semibold transition ${
                effectiveView === "grid"
                  ? "bg-[#171717] text-[#F8F7F4]"
                  : "text-[#171717]/70 hover:text-[#171717]"
              }`}
            >
              <LayoutGrid className="h-3 w-3" aria-hidden="true" />
              <span>Grid</span>
            </button>
          </div>
        </div>

        {/* Category Tabs */}
        <div
          role="tablist"
          aria-label="Product categories"
          className="no-scrollbar flex items-center gap-1.5 overflow-x-auto"
        >
          {CATEGORY_TABS.map((tab) => {
            const isSelected = selectedCategory === tab.value;
            const count = countsByCategory[tab.value];
            return (
              <button
                key={tab.value}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => handleSelectCategory(tab.value)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] transition ${
                  isSelected
                    ? "border-[#171717] bg-[#171717] text-[#F8F7F4]"
                    : "border-[#171717]/15 bg-white/75 text-[#171717]/75 hover:border-[#171717] hover:text-[#171717]"
                }`}
              >
                <span>{tab.label}</span>
                {status === "ready" && (
                  <span
                    className={`font-mono text-[10px] ${
                      isSelected ? "text-[#F8F7F4]/70" : "text-[#171717]/45"
                    }`}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Desktop Interactive Stage <-> Grid View Toggle */}
        <div
          role="group"
          aria-label="Catalog display mode"
          className="hidden shrink-0 rounded-full border border-[#171717]/15 bg-white/80 p-0.5 lg:inline-flex"
        >
          <button
            type="button"
            onClick={() => handleSelectView("stage")}
            aria-pressed={effectiveView === "stage"}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold transition ${
              effectiveView === "stage"
                ? "bg-[#171717] text-[#F8F7F4]"
                : "text-[#171717]/70 hover:text-[#171717]"
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Stage View</span>
          </button>
          <button
            type="button"
            onClick={() => handleSelectView("grid")}
            aria-pressed={effectiveView === "grid"}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold transition ${
              effectiveView === "grid"
                ? "bg-[#171717] text-[#F8F7F4]"
                : "text-[#171717]/70 hover:text-[#171717]"
            }`}
          >
            <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Grid View</span>
          </button>
        </div>
      </div>

      {/* Main Content Area (4 States: Loading, Error + Retry, Empty, Success) */}
      <div
        className={
          isStageLockedViewport
            ? "mt-2.5 flex min-h-0 flex-1 flex-col"
            : "mt-4"
        }
      >
        {status === "loading" && (
          <div
            aria-label="Loading catalog"
            className="grid animate-pulse grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
          >
            {[0, 1, 2, 3].map((item) => (
              <div
                key={item}
                className="rounded-3xl border border-[#171717]/10 bg-white/60 p-4"
              >
                <div className="aspect-square rounded-2xl bg-[#171717]/8" />
                <div className="mt-4 h-4 w-3/4 rounded-full bg-[#171717]/10" />
                <div className="mt-2 h-3 w-1/2 rounded-full bg-[#171717]/8" />
                <div className="mt-4 h-10 rounded-full bg-[#171717]/10" />
              </div>
            ))}
          </div>
        )}

        {status === "error" && (
          <div className="mx-auto max-w-md rounded-3xl border border-[#171717]/12 bg-white p-8 text-center shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#171717]/50">
              SLAYY Catalog
            </p>
            <h2 className="mt-2 text-lg font-semibold">
              Unable to load pieces
            </h2>
            <p className="mt-2 text-sm text-[#171717]/65">
              {errorMessage ?? "Please try again in a moment."}
            </p>
            <button
              type="button"
              onClick={() => void fetchCatalog()}
              className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#171717] px-5 py-2.5 text-sm font-medium text-[#F8F7F4] transition hover:bg-[#171717]/90"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              <span>Retry</span>
            </button>
          </div>
        )}

        {status === "ready" && filteredProducts.length === 0 && (
          <div className="mx-auto max-w-md rounded-3xl border border-[#171717]/12 bg-white/85 p-10 text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#171717]/45">
              SLAYY Studio
            </p>
            <h2 className="mt-2 text-xl font-semibold tracking-tight">
              No pieces in this category yet
            </h2>
            <p className="mt-2 text-sm text-[#171717]/65">
              Try another silhouette tab or switch back to view the full studio
              lineup.
            </p>
            {selectedCategory !== "ALL" && products.length > 0 && (
              <button
                type="button"
                onClick={() => handleSelectCategory("ALL")}
                className="mt-5 inline-flex items-center justify-center rounded-full bg-[#171717] px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-[#F8F7F4] transition hover:bg-[#171717]/90"
              >
                View All Pieces
              </button>
            )}
          </div>
        )}

        {status === "ready" &&
          filteredProducts.length > 0 &&
          effectiveView === "grid" && (
            <ProductGridView
              products={filteredProducts}
              onAddToCart={onAddToCart}
            />
          )}

        {status === "ready" &&
          filteredProducts.length > 0 &&
          effectiveView === "stage" &&
          selectedCategory === "SNEAKER" && (
            <FloatingSneakerStage
              products={filteredProducts}
              onAddToCart={onAddToCart}
            />
          )}

        {status === "ready" &&
          filteredProducts.length > 0 &&
          effectiveView === "stage" &&
          (selectedCategory === "HOODIE" ||
            selectedCategory === "TEE" ||
            selectedCategory === "PANTS") && (
            <HangingRailStage
              products={filteredProducts}
              category={selectedCategory}
              onAddToCart={onAddToCart}
            />
          )}
      </div>
    </div>
  );
}
