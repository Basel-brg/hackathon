"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import {
  addCartLine,
  addLookBundleLines,
  parseStoredBundles,
  parseStoredCart,
  removeCartLine,
  summarizeCart,
  updateCartLineQty,
} from "./cart.logic";
import type { BundleRegistry, CartContextValue, CartLine } from "./cart.types";

export type { CartLine, CartContextValue, CartSummary } from "./cart.types";

const CART_KEY = "slayy.cart.v1";
const BUNDLES_KEY = "slayy.cart.bundles.v1";
const DEFAULT_BUNDLE_PCT = 10;

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [bundles, setBundles] = useState<BundleRegistry>({});
  const [isOpen, setIsOpen] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      setLines(parseStoredCart(window.localStorage.getItem(CART_KEY)));
      setBundles(parseStoredBundles(window.localStorage.getItem(BUNDLES_KEY)));
    } catch {
      // storage unavailable: start empty
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(CART_KEY, JSON.stringify(lines));
      window.localStorage.setItem(BUNDLES_KEY, JSON.stringify(bundles));
    } catch {
      // ignore quota / privacy-mode errors
    }
  }, [lines, bundles, hydrated]);

  const addItem = useCallback((line: CartLine) => {
    setLines((prev) => addCartLine(prev, line));
    setIsOpen(true);
  }, []);

  const addLookBundle = useCallback((lookId: string, items: CartLine[]) => {
    setLines((prev) => addLookBundleLines(prev, lookId, items));
    setBundles((prev) => ({
      ...prev,
      [lookId]: {
        productIds: Array.from(new Set(items.map((i) => i.productId))),
        discountPct: DEFAULT_BUNDLE_PCT,
      },
    }));
    setIsOpen(true);
  }, []);

  const removeItem = useCallback((variantId: string, lookBundleId?: string) => {
    setLines((prev) => removeCartLine(prev, variantId, lookBundleId));
  }, []);

  const updateQty = useCallback((variantId: string, quantity: number, lookBundleId?: string) => {
    setLines((prev) => updateCartLineQty(prev, variantId, quantity, lookBundleId));
  }, []);

  const clearCart = useCallback(() => {
    setLines([]);
    setBundles({});
  }, []);

  const summary = useMemo(() => summarizeCart(lines, bundles), [lines, bundles]);

  const value = useMemo<CartContextValue>(
    () => ({ lines, addItem, addLookBundle, removeItem, updateQty, clearCart, summary, isOpen, setIsOpen }),
    [lines, addItem, addLookBundle, removeItem, updateQty, clearCart, summary, isOpen],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used within a CartProvider");
  return ctx;
}
