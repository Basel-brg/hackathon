import { describe, expect, it } from "vitest";
import {
  addCartLine,
  addLookBundleLines,
  parseStoredBundles,
  parseStoredCart,
  removeCartLine,
  summarizeCart,
  updateCartLineQty,
} from "../cart.logic";
import type { CartLine } from "../cart.types";

function line(over: Partial<CartLine> = {}): CartLine {
  return {
    variantId: "v1",
    productId: "p1",
    name: "Tee",
    imageUrl: "https://img/t.png",
    size: "M",
    unitPriceCents: 9000,
    quantity: 1,
    ...over,
  };
}

describe("cart pure logic", () => {
  it("does not mutate frozen input and merges identical variantId + lookBundleId", () => {
    const frozen = Object.freeze([Object.freeze(line())]);
    const next = addCartLine(frozen, line());
    expect(next).toHaveLength(1);
    expect(next[0].quantity).toBe(2);
    expect(frozen[0].quantity).toBe(1);
    expect(removeCartLine(next, "v1", undefined)).toEqual([]);
  });

  it("keeps same variant standalone and in a bundle as 2 lines", () => {
    const next = addCartLine([line()], line({ lookBundleId: "look1" }));
    expect(next).toHaveLength(2);
  });

  it("clamps merged quantity to 10", () => {
    const next = addCartLine([line({ quantity: 9 })], line({ quantity: 5 }));
    expect(next[0].quantity).toBe(10);
  });

  it("removes only the targeted line", () => {
    const lines = [line(), line({ lookBundleId: "look1" })];
    const next = removeCartLine(lines, "v1", "look1");
    expect(next).toHaveLength(1);
    expect(next[0].lookBundleId).toBeUndefined();
  });

  it("updates qty for a specific line, removes at <=0, clamps 1..10", () => {
    const lines = Object.freeze([line(), line({ lookBundleId: "look1" })]);
    const up = updateCartLineQty(lines, "v1", 4, "look1");
    expect(up[0].quantity).toBe(1);
    expect(up[1].quantity).toBe(4);
    expect(updateCartLineQty(lines, "v1", 99, undefined)[0].quantity).toBe(10);
    expect(updateCartLineQty(lines, "v1", 0, undefined)).toHaveLength(1);
    expect(updateCartLineQty(lines, "v1", -3, "look1")).toHaveLength(1);
  });

  it("addLookBundleLines tags items with lookId and merges", () => {
    const frozen = Object.freeze([line({ lookBundleId: "look1" })]);
    const next = addLookBundleLines(frozen, "look1", [
      line({ lookBundleId: "ignored" }),
      line({ variantId: "v2", productId: "p2", name: "Pants" }),
    ]);
    expect(next).toHaveLength(2);
    expect(next.every((l) => l.lookBundleId === "look1")).toBe(true);
    expect(next[0].quantity).toBe(2);
  });
});

describe("summarizeCart", () => {
  const bundles = { look1: { productIds: ["p1", "p2"], discountPct: 10 } };

  it("computes itemCount and subtotal without bundle", () => {
    const s = summarizeCart([line({ quantity: 2 })], {});
    expect(s).toEqual({ itemCount: 2, subtotalCents: 18000, bundleDiscountPreviewCents: 0, totalCents: 18000 });
  });

  it("applies 10% when all bundle products are present", () => {
    const lines = [
      line({ lookBundleId: "look1" }),
      line({ variantId: "v2", productId: "p2", unitPriceCents: 5001, lookBundleId: "look1" }),
    ];
    const s = summarizeCart(lines, bundles);
    expect(s.subtotalCents).toBe(14001);
    expect(s.bundleDiscountPreviewCents).toBe(Math.round(14001 * 0.1));
    expect(s.totalCents).toBe(14001 - 1400);
  });

  it("no discount when a bundle product was removed", () => {
    const s = summarizeCart([line({ lookBundleId: "look1" })], bundles);
    expect(s.bundleDiscountPreviewCents).toBe(0);
  });

  it("sets = min qty across bundle products", () => {
    const lines = [
      line({ quantity: 3, lookBundleId: "look1" }),
      line({ variantId: "v2", productId: "p2", unitPriceCents: 1000, quantity: 2, lookBundleId: "look1" }),
    ];
    const s = summarizeCart(lines, bundles);
    // sets=2: (9000 + 1000) * 2 = 20000 -> 10% = 2000
    expect(s.bundleDiscountPreviewCents).toBe(2000);
  });

  it("sums sizes of the same product when computing sets", () => {
    const lines = [
      line({ quantity: 1, lookBundleId: "look1" }),
      line({ variantId: "v1b", size: "L", quantity: 1, lookBundleId: "look1" }),
      line({ variantId: "v2", productId: "p2", unitPriceCents: 1000, quantity: 2, lookBundleId: "look1" }),
    ];
    expect(summarizeCart(lines, bundles).bundleDiscountPreviewCents).toBe(2000);
  });

  it("ignores lines without a registered bundle", () => {
    const s = summarizeCart([line({ lookBundleId: "unknown" })], bundles);
    expect(s.bundleDiscountPreviewCents).toBe(0);
  });
});

describe("parseStored*", () => {
  it("rejects garbage and wrong shapes", () => {
    expect(parseStoredCart(null)).toEqual([]);
    expect(parseStoredCart("not json")).toEqual([]);
    expect(parseStoredCart("{}")).toEqual([]);
    expect(parseStoredCart(JSON.stringify([{ variantId: "v1" }]))).toEqual([]);
    expect(parseStoredCart(JSON.stringify([{ ...line(), quantity: "2" }]))).toEqual([]);
    expect(parseStoredBundles("garbage")).toEqual({});
    expect(parseStoredBundles(JSON.stringify({ a: { productIds: "x" } }))).toEqual({});
  });

  it("accepts valid payloads", () => {
    const l = line({ lookBundleId: "look1" });
    expect(parseStoredCart(JSON.stringify([l]))).toEqual([l]);
    const b = { look1: { productIds: ["p1"], discountPct: 10 } };
    expect(parseStoredBundles(JSON.stringify(b))).toEqual(b);
  });
});
