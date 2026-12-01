export type Category = "HOODIE" | "TEE" | "PANTS" | "SNEAKER";

export type CategoryFilter = "ALL" | Category;

export type CatalogViewMode = "stage" | "grid";

export const CATEGORIES: readonly Category[] = [
  "HOODIE",
  "TEE",
  "PANTS",
  "SNEAKER",
] as const;

export function isCategory(value: string): value is Category {
  return (
    value === "HOODIE" ||
    value === "TEE" ||
    value === "PANTS" ||
    value === "SNEAKER"
  );
}

export interface VariantDto {
  id: string;
  size: string;
  stock: number;
}

export interface ProductDto {
  id: string;
  slug: string;
  name: string;
  description: string;
  category: Category;
  priceCents: number;
  imageUrl: string;
  secondaryImageUrls: string[];
  variants: VariantDto[];
}

export interface LookItemDto {
  id: string;
  pinX: number; // 0..100 percentage from left
  pinY: number; // 0..100 percentage from top
  sortOrder: number;
  product: ProductDto;
}

export interface LookDto {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  modelImageUrl: string;
  bundleDiscountPct: number; // e.g. 10
  items: LookItemDto[];
}

export interface ProductsApiResponse {
  products: ProductDto[];
}

export interface LooksApiResponse {
  looks: LookDto[];
}
