export interface CartLine {
  variantId: string;
  productId: string;
  name: string;
  imageUrl: string;
  size: string;
  unitPriceCents: number;
  quantity: number;
  lookBundleId?: string;
}

export interface CartSummary {
  itemCount: number;
  subtotalCents: number;
  bundleDiscountPreviewCents: number;
  totalCents: number;
}

export interface CartContextValue {
  lines: CartLine[];
  addItem: (line: CartLine) => void;
  addLookBundle: (lookId: string, items: CartLine[]) => void;
  removeItem: (variantId: string, lookBundleId?: string) => void;
  updateQty: (variantId: string, quantity: number, lookBundleId?: string) => void;
  clearCart: () => void;
  summary: CartSummary;
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
}

export interface BundleInfo {
  productIds: string[];
  discountPct: number;
}

export type BundleRegistry = Record<string, BundleInfo>;
