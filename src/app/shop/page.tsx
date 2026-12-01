import { listPublicProducts } from "@/modules/catalog/catalog.public";
import {
  isCategory,
  type CatalogViewMode,
  type CategoryFilter,
  type ProductDto,
} from "@/modules/catalog/catalog.types";
import { CatalogExplorer } from "@/modules/catalog/components/CatalogExplorer";

export const dynamic = "force-dynamic";

interface ShopPageProps {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}

function pickParam(
  value: string | string[] | undefined
): string | undefined {
  if (typeof value === "string") {
    return value;
  }
  if (Array.isArray(value)) {
    return value[0];
  }
  return undefined;
}

export default async function ShopPage({ searchParams }: ShopPageProps) {
  const resolvedParams = searchParams !== undefined ? await searchParams : {};

  const rawCategory = pickParam(resolvedParams.category);
  const normalizedCategory = rawCategory?.trim().toUpperCase();
  const initialCategory: CategoryFilter =
    normalizedCategory !== undefined && isCategory(normalizedCategory)
      ? normalizedCategory
      : "ALL";

  const rawView = pickParam(resolvedParams.view)?.trim().toLowerCase();
  const initialView: CatalogViewMode =
    rawView === "grid"
      ? "grid"
      : rawView === "stage"
        ? "stage"
        : initialCategory === "ALL"
          ? "grid"
          : "stage";

  let products: ProductDto[] = [];
  let initialError: string | null = null;

  try {
    products = await listPublicProducts();
  } catch (error) {
    console.error("[ShopPage] Failed to load public products:", error);
    initialError =
      "We could not load the catalog right now. Please try again.";
  }

  return (
    <main className="min-h-[calc(100dvh-64px)] overflow-x-clip bg-[#F8F7F4] text-[#171717]">
      <CatalogExplorer
        products={products}
        initialCategory={initialCategory}
        initialView={initialView}
        initialError={initialError}
      />
    </main>
  );
}
