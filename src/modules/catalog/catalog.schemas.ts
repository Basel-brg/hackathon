import { z } from "zod/v4";

export const CATEGORIES = ["HOODIE", "TEE", "PANTS", "SNEAKER"] as const;
export type CategoryValue = (typeof CATEGORIES)[number];

const slugSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug must be lowercase kebab-case");

const categorySchema = z.enum(CATEGORIES);

export const variantInputSchema = z
  .object({
    size: z.string().trim().min(1).max(10),
    stock: z.number().int().min(0),
  })
  .strict();

// Base shapes carry no defaults so the update schemas (partial) never inject values.
const productBaseShape = {
  slug: slugSchema,
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(5000),
  category: categorySchema,
  priceCents: z.number().int().positive(),
  imageUrl: z.url(),
  secondaryImageUrls: z.array(z.url()),
  isActive: z.boolean(),
  variants: z.array(variantInputSchema).min(1),
};

function uniqueSizes(variants: { size: string }[] | undefined): boolean {
  if (!variants) return true;
  return new Set(variants.map((v) => v.size)).size === variants.length;
}

const SIZES_MSG = "Variant sizes must be unique";

export const productCreateSchema = z
  .object({
    ...productBaseShape,
    secondaryImageUrls: productBaseShape.secondaryImageUrls.default([]),
    isActive: productBaseShape.isActive.default(true),
  })
  .strict()
  .refine((p) => uniqueSizes(p.variants), { message: SIZES_MSG, path: ["variants"] });

export const productUpdateSchema = z
  .object(productBaseShape)
  .partial()
  .strict()
  .refine((p) => uniqueSizes(p.variants), { message: SIZES_MSG, path: ["variants"] });

export const lookItemInputSchema = z
  .object({
    productId: z.uuid(),
    pinX: z.number().min(0).max(100),
    pinY: z.number().min(0).max(100),
    sortOrder: z.number().int().min(0).default(0),
  })
  .strict();

const lookBaseShape = {
  slug: slugSchema,
  title: z.string().trim().min(1).max(120),
  subtitle: z.string().trim().max(240),
  modelImageUrl: z.url(),
  bundleDiscountPct: z.number().int().min(0).max(90),
  sortOrder: z.number().int(),
  isActive: z.boolean(),
  items: z.array(lookItemInputSchema).min(1),
};

function uniqueProducts(items: { productId: string }[] | undefined): boolean {
  if (!items) return true;
  return new Set(items.map((i) => i.productId)).size === items.length;
}

const PRODUCTS_MSG = "A product can only appear once in a look";

export const lookCreateSchema = z
  .object({
    ...lookBaseShape,
    subtitle: lookBaseShape.subtitle.default(""),
    bundleDiscountPct: lookBaseShape.bundleDiscountPct.default(10),
    sortOrder: lookBaseShape.sortOrder.default(0),
    isActive: lookBaseShape.isActive.default(true),
  })
  .strict()
  .refine((l) => uniqueProducts(l.items), { message: PRODUCTS_MSG, path: ["items"] });

export const lookUpdateSchema = z
  .object(lookBaseShape)
  .partial()
  .strict()
  .refine((l) => uniqueProducts(l.items), { message: PRODUCTS_MSG, path: ["items"] });

export const adminProductListQuerySchema = z
  .object({
    q: z.string().trim().optional(),
    category: categorySchema.optional(),
  })
  .strict();

export type VariantInput = z.infer<typeof variantInputSchema>;
export type ProductCreateInput = z.infer<typeof productCreateSchema>;
export type ProductUpdateInput = z.infer<typeof productUpdateSchema>;
export type LookItemInput = z.infer<typeof lookItemInputSchema>;
export type LookCreateInput = z.infer<typeof lookCreateSchema>;
export type LookUpdateInput = z.infer<typeof lookUpdateSchema>;

export type AdminVariantDto = { id: string; size: string; stock: number };
export type AdminProductDto = {
  id: string;
  slug: string;
  name: string;
  description: string;
  category: CategoryValue;
  priceCents: number;
  imageUrl: string;
  secondaryImageUrls: string[];
  isActive: boolean;
  createdAt: string;
  variants: AdminVariantDto[];
  totalStock: number;
};
export type AdminLookItemDto = {
  id: string;
  productId: string;
  productName: string;
  productImageUrl: string;
  pinX: number;
  pinY: number;
  sortOrder: number;
};
export type AdminLookDto = {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  modelImageUrl: string;
  bundleDiscountPct: number;
  sortOrder: number;
  isActive: boolean;
  items: AdminLookItemDto[];
};
