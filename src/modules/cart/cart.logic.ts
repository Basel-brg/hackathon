import { z } from "zod/v4";
import type { BundleRegistry, CartLine, CartSummary } from "./cart.types";

const MIN_QTY = 1;
const MAX_QTY = 10;

function clampQty(quantity: number): number {
  return Math.min(MAX_QTY, Math.max(MIN_QTY, Math.trunc(quantity)));
}

function sameLine(line: CartLine, variantId: string, lookBundleId: string | undefined): boolean {
  return line.variantId === variantId && line.lookBundleId === lookBundleId;
}

export function addCartLine(lines: readonly CartLine[], incoming: CartLine): CartLine[] {
  const quantity = clampQty(incoming.quantity);
  const exists = lines.some((l) => sameLine(l, incoming.variantId, incoming.lookBundleId));
  if (!exists) return [...lines, { ...incoming, quantity }];
  return lines.map((l) =>
    sameLine(l, incoming.variantId, incoming.lookBundleId)
      ? { ...l, quantity: clampQty(l.quantity + quantity) }
      : l,
  );
}

export function removeCartLine(
  lines: readonly CartLine[],
  variantId: string,
  lookBundleId?: string,
): CartLine[] {
  return lines.filter((l) => !sameLine(l, variantId, lookBundleId));
}

export function updateCartLineQty(
  lines: readonly CartLine[],
  variantId: string,
  quantity: number,
  lookBundleId?: string,
): CartLine[] {
  if (quantity <= 0) return removeCartLine(lines, variantId, lookBundleId);
  const next = clampQty(quantity);
  return lines.map((l) => (sameLine(l, variantId, lookBundleId) ? { ...l, quantity: next } : l));
}

export function addLookBundleLines(
  lines: readonly CartLine[],
  lookId: string,
  items: readonly CartLine[],
): CartLine[] {
  return items.reduce<CartLine[]>(
    (acc, item) => addCartLine(acc, { ...item, lookBundleId: lookId }),
    [...lines],
  );
}

export function summarizeCart(
  lines: readonly CartLine[],
  bundles: Readonly<BundleRegistry>,
): CartSummary {
  const itemCount = lines.reduce((n, l) => n + l.quantity, 0);
  const subtotalCents = lines.reduce((sum, l) => sum + l.unitPriceCents * l.quantity, 0);

  let discount = 0;
  for (const [lookId, info] of Object.entries(bundles)) {
    if (info.productIds.length === 0) continue;
    const bundleLines = lines.filter((l) => l.lookBundleId === lookId);
    const qtyByProduct = new Map<string, number>();
    const priceByProduct = new Map<string, number>();
    for (const l of bundleLines) {
      qtyByProduct.set(l.productId, (qtyByProduct.get(l.productId) ?? 0) + l.quantity);
      if (!priceByProduct.has(l.productId)) priceByProduct.set(l.productId, l.unitPriceCents);
    }
    if (!info.productIds.every((id) => (qtyByProduct.get(id) ?? 0) > 0)) continue;
    const sets = Math.min(...info.productIds.map((id) => qtyByProduct.get(id) ?? 0));
    const setPrice = info.productIds.reduce((sum, id) => sum + (priceByProduct.get(id) ?? 0), 0);
    discount += Math.round((setPrice * sets * info.discountPct) / 100);
  }

  return {
    itemCount,
    subtotalCents,
    bundleDiscountPreviewCents: discount,
    totalCents: subtotalCents - discount,
  };
}

const cartLineSchema = z
  .object({
    variantId: z.string().min(1),
    productId: z.string().min(1),
    name: z.string(),
    imageUrl: z.string(),
    size: z.string(),
    unitPriceCents: z.number().int().nonnegative(),
    quantity: z.number().int().min(MIN_QTY).max(MAX_QTY),
    lookBundleId: z.string().min(1).optional(),
  })
  .strict();

const storedCartSchema = z.array(cartLineSchema);

const storedBundlesSchema = z.record(
  z.string(),
  z
    .object({
      productIds: z.array(z.string()),
      discountPct: z.number().min(0).max(100),
    })
    .strict(),
);

function safeJson(raw: string | null): unknown {
  if (raw === null) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function parseStoredCart(raw: string | null): CartLine[] {
  const parsed = storedCartSchema.safeParse(safeJson(raw));
  return parsed.success ? parsed.data : [];
}

export function parseStoredBundles(raw: string | null): BundleRegistry {
  const parsed = storedBundlesSchema.safeParse(safeJson(raw));
  return parsed.success ? parsed.data : {};
}
