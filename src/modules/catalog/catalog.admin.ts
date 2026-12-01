import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type {
  AdminLookDto,
  AdminProductDto,
  CategoryValue,
  LookCreateInput,
  LookUpdateInput,
  ProductCreateInput,
  ProductUpdateInput,
  VariantInput,
} from "./catalog.schemas";

export class CatalogError extends Error {
  readonly status: 404 | 409 | 422;
  constructor(status: 404 | 409 | 422, message: string) {
    super(message);
    this.name = "CatalogError";
    this.status = status;
  }
}

const productInclude = {
  variants: { orderBy: { size: "asc" } },
} satisfies Prisma.ProductInclude;

const lookInclude = {
  items: {
    orderBy: { sortOrder: "asc" },
    include: { product: { select: { name: true, imageUrl: true } } },
  },
} satisfies Prisma.LookInclude;

type ProductRow = Prisma.ProductGetPayload<{ include: typeof productInclude }>;
type LookRow = Prisma.LookGetPayload<{ include: typeof lookInclude }>;

function toProductDto(row: ProductRow): AdminProductDto {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    description: row.description,
    category: row.category,
    priceCents: row.priceCents,
    imageUrl: row.imageUrl,
    secondaryImageUrls: row.secondaryImageUrls,
    isActive: row.isActive,
    createdAt: row.createdAt.toISOString(),
    variants: row.variants.map((v) => ({ id: v.id, size: v.size, stock: v.stock })),
    totalStock: row.variants.reduce((sum, v) => sum + v.stock, 0),
  };
}

function toLookDto(row: LookRow): AdminLookDto {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    subtitle: row.subtitle ?? "",
    modelImageUrl: row.modelImageUrl,
    bundleDiscountPct: row.bundleDiscountPct,
    sortOrder: row.sortOrder,
    isActive: row.isActive,
    items: row.items.map((i) => ({
      id: i.id,
      productId: i.productId,
      productName: i.product.name,
      productImageUrl: i.product.imageUrl,
      pinX: i.pinX,
      pinY: i.pinY,
      sortOrder: i.sortOrder,
    })),
  };
}

function isUniqueViolation(e: unknown): boolean {
  return e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";
}

/** Run a DB operation, translating slug unique violations into 409. */
async function withSlugConflict<T>(label: string, fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (e) {
    if (isUniqueViolation(e)) {
      throw new CatalogError(409, `${label} slug is already in use`);
    }
    throw e;
  }
}

// ---------------------------------------------------------------- products

export async function listAdminProducts(filter: {
  q?: string;
  category?: CategoryValue;
}): Promise<AdminProductDto[]> {
  const where: Prisma.ProductWhereInput = {};
  if (filter.category) where.category = filter.category;
  if (filter.q) {
    where.OR = [
      { name: { contains: filter.q, mode: "insensitive" } },
      { slug: { contains: filter.q, mode: "insensitive" } },
    ];
  }
  const rows = await prisma.product.findMany({
    where,
    include: productInclude,
    orderBy: { createdAt: "desc" },
  });
  return rows.map(toProductDto);
}

export async function createProduct(input: ProductCreateInput): Promise<AdminProductDto> {
  const { variants, ...fields } = input;
  const row = await withSlugConflict("Product", () =>
    prisma.product.create({
      data: {
        ...fields,
        variants: { create: variants.map((v) => ({ size: v.size, stock: v.stock })) },
      },
      include: productInclude,
    }),
  );
  return toProductDto(row);
}

async function replaceVariants(
  tx: Prisma.TransactionClient,
  productId: string,
  variants: VariantInput[],
): Promise<void> {
  const existing = await tx.productVariant.findMany({ where: { productId } });
  const wanted = new Set(variants.map((v) => v.size));

  for (const v of variants) {
    await tx.productVariant.upsert({
      where: { productId_size: { productId, size: v.size } },
      update: { stock: v.stock },
      create: { productId, size: v.size, stock: v.stock },
    });
  }

  for (const old of existing) {
    if (wanted.has(old.size)) continue;
    const referenced = await tx.orderItem.count({ where: { variantId: old.id } });
    if (referenced > 0) {
      await tx.productVariant.update({ where: { id: old.id }, data: { stock: 0 } });
    } else {
      await tx.productVariant.delete({ where: { id: old.id } });
    }
  }
}

export async function updateProduct(id: string, input: ProductUpdateInput): Promise<AdminProductDto> {
  const { variants, ...fields } = input;
  const row = await withSlugConflict("Product", () =>
    prisma.$transaction(async (tx) => {
      const found = await tx.product.findUnique({ where: { id }, select: { id: true } });
      if (!found) throw new CatalogError(404, "Product not found");
      await tx.product.update({ where: { id }, data: fields });
      if (variants) await replaceVariants(tx, id, variants);
      return tx.product.findUniqueOrThrow({ where: { id }, include: productInclude });
    }),
  );
  return toProductDto(row);
}

export async function deleteOrArchiveProduct(id: string): Promise<"deleted" | "archived"> {
  return prisma.$transaction(async (tx) => {
    const found = await tx.product.findUnique({ where: { id }, select: { id: true } });
    if (!found) throw new CatalogError(404, "Product not found");

    const referenced = await tx.orderItem.count({ where: { productId: id } });
    if (referenced > 0) {
      await tx.product.update({ where: { id }, data: { isActive: false } });
      return "archived" as const;
    }
    await tx.lookItem.deleteMany({ where: { productId: id } });
    await tx.productVariant.deleteMany({ where: { productId: id } });
    await tx.product.delete({ where: { id } });
    return "deleted" as const;
  });
}

// ------------------------------------------------------------------- looks

export async function listAdminLooks(): Promise<AdminLookDto[]> {
  const rows = await prisma.look.findMany({
    include: lookInclude,
    orderBy: { sortOrder: "asc" },
  });
  return rows.map(toLookDto);
}

async function assertProductsExist(
  tx: Prisma.TransactionClient,
  items: { productId: string }[],
): Promise<void> {
  const ids = [...new Set(items.map((i) => i.productId))];
  const count = await tx.product.count({ where: { id: { in: ids } } });
  if (count !== ids.length) {
    throw new CatalogError(422, "One or more look items reference a product that does not exist");
  }
}

export async function createLook(input: LookCreateInput): Promise<AdminLookDto> {
  const { items, ...fields } = input;
  const row = await withSlugConflict("Look", () =>
    prisma.$transaction(async (tx) => {
      await assertProductsExist(tx, items);
      return tx.look.create({
        data: {
          ...fields,
          items: {
            create: items.map((i) => ({
              productId: i.productId,
              pinX: i.pinX,
              pinY: i.pinY,
              sortOrder: i.sortOrder,
            })),
          },
        },
        include: lookInclude,
      });
    }),
  );
  return toLookDto(row);
}

export async function updateLook(id: string, input: LookUpdateInput): Promise<AdminLookDto> {
  const { items, ...fields } = input;
  const row = await withSlugConflict("Look", () =>
    prisma.$transaction(async (tx) => {
      const found = await tx.look.findUnique({ where: { id }, select: { id: true } });
      if (!found) throw new CatalogError(404, "Look not found");
      if (items) await assertProductsExist(tx, items);
      await tx.look.update({ where: { id }, data: fields });
      if (items) {
        await tx.lookItem.deleteMany({ where: { lookId: id } });
        await tx.lookItem.createMany({
          data: items.map((i) => ({
            lookId: id,
            productId: i.productId,
            pinX: i.pinX,
            pinY: i.pinY,
            sortOrder: i.sortOrder,
          })),
        });
      }
      return tx.look.findUniqueOrThrow({ where: { id }, include: lookInclude });
    }),
  );
  return toLookDto(row);
}

export async function deleteLook(id: string): Promise<"deleted"> {
  return prisma.$transaction(async (tx) => {
    const found = await tx.look.findUnique({ where: { id }, select: { id: true } });
    if (!found) throw new CatalogError(404, "Look not found");
    await tx.lookItem.deleteMany({ where: { lookId: id } });
    await tx.look.delete({ where: { id } });
    return "deleted" as const;
  });
}
