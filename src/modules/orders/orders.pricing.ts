export class OrderConflictError extends Error {
  readonly status = 409 as const;
  constructor(message: string) {
    super(message);
    this.name = "OrderConflictError";
  }
}

export class OrderValidationError extends Error {
  readonly status = 422 as const;
  constructor(message: string) {
    super(message);
    this.name = "OrderValidationError";
  }
}

export interface PricingInputItem {
  variantId: string;
  quantity: number;
  lookBundleId?: string | undefined;
}

export interface CatalogVariant {
  id: string;
  productId: string;
  size: string;
  stock: number;
  priceCents: number;
  productName: string;
}

export interface CatalogLook {
  id: string;
  bundleDiscountPct: number;
  requiredProductIds: string[];
}

export interface PricingCatalog {
  variants: Map<string, CatalogVariant>;
  looks: Map<string, CatalogLook>;
}

export interface PricedLine {
  variantId: string;
  productId: string;
  productName: string;
  size: string;
  unitPriceCents: number;
  quantity: number;
  lookBundleId: string | null;
}

export interface PricingResult {
  lines: PricedLine[];
  subtotalCents: number;
  discountCents: number;
  totalCents: number;
  stockDecrements: Map<string, number>;
}

export function computeAuthoritativeOrder(
  items: readonly PricingInputItem[],
  catalog: PricingCatalog,
): PricingResult {
  const lines: PricedLine[] = [];
  const stockDecrements = new Map<string, number>();
  let subtotalCents = 0;

  for (const item of items) {
    const variant = catalog.variants.get(item.variantId);
    if (!variant) {
      throw new OrderValidationError("Item is no longer available");
    }
    lines.push({
      variantId: variant.id,
      productId: variant.productId,
      productName: variant.productName,
      size: variant.size,
      unitPriceCents: variant.priceCents,
      quantity: item.quantity,
      lookBundleId: item.lookBundleId ?? null,
    });
    subtotalCents += variant.priceCents * item.quantity;
    stockDecrements.set(variant.id, (stockDecrements.get(variant.id) ?? 0) + item.quantity);
  }

  for (const [variantId, qty] of stockDecrements) {
    const variant = catalog.variants.get(variantId);
    if (variant && qty > variant.stock) {
      throw new OrderConflictError(`Out of stock: ${variant.productName} (${variant.size})`);
    }
  }

  const groups = new Map<string, PricedLine[]>();
  for (const line of lines) {
    if (line.lookBundleId === null) continue;
    const group = groups.get(line.lookBundleId);
    if (group) group.push(line);
    else groups.set(line.lookBundleId, [line]);
  }

  let discountCents = 0;
  for (const [lookId, group] of groups) {
    const look = catalog.looks.get(lookId);
    if (!look || look.requiredProductIds.length === 0) continue;

    let sets = Number.POSITIVE_INFINITY;
    let setPriceCents = 0;
    for (const productId of look.requiredProductIds) {
      let qty = 0;
      let unitPrice: number | null = null;
      for (const line of group) {
        if (line.productId === productId) {
          qty += line.quantity;
          if (unitPrice === null) unitPrice = line.unitPriceCents;
        }
      }
      sets = Math.min(sets, qty);
      setPriceCents += unitPrice ?? 0;
    }
    if (sets > 0 && Number.isFinite(sets)) {
      discountCents += Math.round((setPriceCents * sets * look.bundleDiscountPct) / 100);
    }
  }

  return {
    lines,
    subtotalCents,
    discountCents,
    totalCents: subtotalCents - discountCents,
    stockDecrements,
  };
}
