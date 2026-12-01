import { prisma } from "@/lib/prisma";
import type {
  Category,
  LookDto,
  LookItemDto,
  ProductDto,
  VariantDto,
} from "./catalog.types";

const APPAREL_SIZE_RANK: Readonly<Record<string, number>> = {
  XXS: 0,
  XS: 1,
  S: 2,
  M: 3,
  L: 4,
  XL: 5,
  XXL: 6,
  "2XL": 6,
  "3XL": 7,
};

interface VariantRecord {
  id: string;
  size: string;
  stock: number;
}

interface ProductRecord {
  id: string;
  slug: string;
  name: string;
  description: string;
  category: Category;
  priceCents: number;
  imageUrl: string;
  secondaryImageUrls: string[];
  variants: VariantRecord[];
}

interface LookItemRecord {
  id: string;
  pinX: number;
  pinY: number;
  sortOrder: number;
  product: ProductRecord;
}

interface LookRecord {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  modelImageUrl: string;
  bundleDiscountPct: number;
  items: LookItemRecord[];
}

function compareSizes(a: string, b: string): number {
  const rankA = APPAREL_SIZE_RANK[a.toUpperCase()];
  const rankB = APPAREL_SIZE_RANK[b.toUpperCase()];

  if (rankA !== undefined && rankB !== undefined) {
    return rankA - rankB;
  }

  const numA = Number(a);
  const numB = Number(b);
  if (!Number.isNaN(numA) && !Number.isNaN(numB)) {
    return numA - numB;
  }

  return a.localeCompare(b, "en", { numeric: true });
}

function mapVariant(record: VariantRecord): VariantDto {
  return {
    id: record.id,
    size: record.size,
    stock: record.stock,
  };
}

function mapProduct(record: ProductRecord): ProductDto {
  const sortedVariants = [...record.variants]
    .map(mapVariant)
    .sort((left, right) => compareSizes(left.size, right.size));

  return {
    id: record.id,
    slug: record.slug,
    name: record.name,
    description: record.description,
    category: record.category,
    priceCents: record.priceCents,
    imageUrl: record.imageUrl,
    secondaryImageUrls: [...record.secondaryImageUrls],
    variants: sortedVariants,
  };
}

function mapLookItem(record: LookItemRecord): LookItemDto {
  return {
    id: record.id,
    pinX: record.pinX,
    pinY: record.pinY,
    sortOrder: record.sortOrder,
    product: mapProduct(record.product),
  };
}

function mapLook(record: LookRecord): LookDto {
  return {
    id: record.id,
    slug: record.slug,
    title: record.title,
    subtitle: record.subtitle,
    modelImageUrl: record.modelImageUrl,
    bundleDiscountPct: record.bundleDiscountPct,
    items: record.items.map(mapLookItem),
  };
}

export async function listPublicProducts(
  category?: Category
): Promise<ProductDto[]> {
  const products = await prisma.product.findMany({
    where: category ? { isActive: true, category } : { isActive: true },
    select: {
      id: true,
      slug: true,
      name: true,
      description: true,
      category: true,
      priceCents: true,
      imageUrl: true,
      secondaryImageUrls: true,
      variants: {
        select: {
          id: true,
          size: true,
          stock: true,
        },
        orderBy: { size: "asc" },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return products.map(mapProduct);
}

export async function getProductBySlug(
  slug: string
): Promise<ProductDto | null> {
  const normalizedSlug = slug.trim();
  if (normalizedSlug.length === 0) {
    return null;
  }

  const product = await prisma.product.findFirst({
    where: {
      slug: normalizedSlug,
      isActive: true,
    },
    select: {
      id: true,
      slug: true,
      name: true,
      description: true,
      category: true,
      priceCents: true,
      imageUrl: true,
      secondaryImageUrls: true,
      variants: {
        select: {
          id: true,
          size: true,
          stock: true,
        },
        orderBy: { size: "asc" },
      },
    },
  });

  return product ? mapProduct(product) : null;
}

export async function listPublicLooks(): Promise<LookDto[]> {
  const looks = await prisma.look.findMany({
    where: { isActive: true },
    select: {
      id: true,
      slug: true,
      title: true,
      subtitle: true,
      modelImageUrl: true,
      bundleDiscountPct: true,
      items: {
        where: {
          product: {
            isActive: true,
          },
        },
        select: {
          id: true,
          pinX: true,
          pinY: true,
          sortOrder: true,
          product: {
            select: {
              id: true,
              slug: true,
              name: true,
              description: true,
              category: true,
              priceCents: true,
              imageUrl: true,
              secondaryImageUrls: true,
              variants: {
                select: {
                  id: true,
                  size: true,
                  stock: true,
                },
                orderBy: { size: "asc" },
              },
            },
          },
        },
        orderBy: { sortOrder: "asc" },
      },
    },
    orderBy: { sortOrder: "asc" },
  });

  return looks.map(mapLook);
}
