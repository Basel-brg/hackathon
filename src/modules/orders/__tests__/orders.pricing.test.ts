import { describe, expect, it } from "vitest";
import {
  OrderConflictError,
  OrderValidationError,
  computeAuthoritativeOrder,
} from "../orders.pricing";
import {
  createOrderItemSchema,
  createOrderSchema,
  customerOrderPatchSchema,
  reuploadDekontSchema,
} from "../orders.schemas";

const catalog = {
  variants: new Map([
    ["v-hoodie-m", { id: "v-hoodie-m", productId: "p-hoodie", size: "M", stock: 1, priceCents: 20000, productName: "Studio Hoodie" }],
    ["v-shoe-42", { id: "v-shoe-42", productId: "p-shoe", size: "42", stock: 3, priceCents: 15000, productName: "Runner 12" }],
    ["v-odd", { id: "v-odd", productId: "p-odd", size: "S", stock: 5, priceCents: 1999, productName: "Odd Tee" }],
    ["v-odd2", { id: "v-odd2", productId: "p-odd2", size: "S", stock: 5, priceCents: 1001, productName: "Odd Pants" }],
  ]),
  looks: new Map([
    ["look-1", { id: "look-1", bundleDiscountPct: 10, requiredProductIds: ["p-hoodie", "p-shoe"] }],
    ["look-odd", { id: "look-odd", bundleDiscountPct: 10, requiredProductIds: ["p-odd", "p-odd2"] }],
  ]),
};

const validBody = {
  items: [{ variantId: "v-shoe-42", quantity: 1 }],
  paymentMethod: "COD",
  shippingName: "Omar",
  shippingPhone: "+90 555 111 22 33",
  shippingAddress: "Besiktas St 10",
  shippingCity: "Istanbul",
};
const dekont =
  "https://firebasestorage.googleapis.com/v0/b/b/o/private%2Fdekonts%2Fuid1%2Fa.png?alt=media&token=t";

describe("authoritative order pricing & stock rules", () => {
  it("applies 10% bundle discount when all active Look products are present", () => {
    const res = computeAuthoritativeOrder(
      [
        { variantId: "v-hoodie-m", quantity: 1, lookBundleId: "look-1" },
        { variantId: "v-shoe-42", quantity: 1, lookBundleId: "look-1" },
      ],
      catalog,
    );
    expect(res.subtotalCents).toBe(35000);
    expect(res.discountCents).toBe(3500);
    expect(res.totalCents).toBe(31500);
    expect(res.lines[0]).toMatchObject({ productName: "Studio Hoodie", size: "M", unitPriceCents: 20000, lookBundleId: "look-1" });
    expect(res.stockDecrements.get("v-shoe-42")).toBe(1);
  });

  it("applies 0 discount if a piece of the Look is missing", () => {
    const res = computeAuthoritativeOrder(
      [{ variantId: "v-hoodie-m", quantity: 1, lookBundleId: "look-1" }],
      catalog,
    );
    expect(res.discountCents).toBe(0);
    expect(res.totalCents).toBe(20000);
  });

  it("discounts only complete sets", () => {
    const res = computeAuthoritativeOrder(
      [
        { variantId: "v-shoe-42", quantity: 2, lookBundleId: "look-1" },
        { variantId: "v-hoodie-m", quantity: 1, lookBundleId: "look-1" },
      ],
      catalog,
    );
    expect(res.discountCents).toBe(3500);
  });

  it("gives 0 discount for an unknown look id without erroring", () => {
    const res = computeAuthoritativeOrder(
      [{ variantId: "v-shoe-42", quantity: 1, lookBundleId: "ghost" }],
      catalog,
    );
    expect(res.discountCents).toBe(0);
    expect(res.lines[0]?.lookBundleId).toBe("ghost");
  });

  it("aggregates duplicate variantIds across standalone and bundle lines and throws 409", () => {
    const run = () =>
      computeAuthoritativeOrder(
        [
          { variantId: "v-hoodie-m", quantity: 1 },
          { variantId: "v-hoodie-m", quantity: 1, lookBundleId: "look-1" },
        ],
        catalog,
      );
    expect(run).toThrow(/Out of stock/i);
    expect(run).toThrow(OrderConflictError);
    try {
      run();
    } catch (err) {
      expect(err).toBeInstanceOf(OrderConflictError);
      if (err instanceof OrderConflictError) expect(err.status).toBe(409);
      if (err instanceof Error) expect(err.message).toBe("Out of stock: Studio Hoodie (M)");
    }
  });

  it("rejects unknown variants with a 422 validation error", () => {
    try {
      computeAuthoritativeOrder([{ variantId: "nope", quantity: 1 }], catalog);
      throw new Error("should have thrown");
    } catch (err) {
      expect(err).toBeInstanceOf(OrderValidationError);
      if (err instanceof OrderValidationError) expect(err.status).toBe(422);
    }
  });

  it("rounds the discount to integer cents", () => {
    const res = computeAuthoritativeOrder(
      [
        { variantId: "v-odd", quantity: 1, lookBundleId: "look-odd" },
        { variantId: "v-odd2", quantity: 1, lookBundleId: "look-odd" },
      ],
      catalog,
    );
    // 3000 * 10 / 100 = 300 exactly; use 1999 + 1001 = 3000 -> adjust with qty to force a fraction
    expect(Number.isInteger(res.discountCents)).toBe(true);
    const frac = computeAuthoritativeOrder(
      [
        { variantId: "v-odd", quantity: 3, lookBundleId: "look-odd" },
        { variantId: "v-odd2", quantity: 3, lookBundleId: "look-odd" },
      ],
      { ...catalog, looks: new Map([["look-odd", { id: "look-odd", bundleDiscountPct: 15, requiredProductIds: ["p-odd", "p-odd2"] }]]) },
    );
    // 3000 * 3 * 15 / 100 = 1350
    expect(frac.discountCents).toBe(1350);
    const rounded = computeAuthoritativeOrder(
      [{ variantId: "v-odd", quantity: 1, lookBundleId: "l" }, { variantId: "v-odd2", quantity: 1, lookBundleId: "l" }],
      { ...catalog, looks: new Map([["l", { id: "l", bundleDiscountPct: 7, requiredProductIds: ["p-odd", "p-odd2"] }]]) },
    );
    // 3000 * 7 / 100 = 210
    expect(rounded.discountCents).toBe(210);
    const half = computeAuthoritativeOrder(
      [{ variantId: "v-odd", quantity: 1, lookBundleId: "l" }],
      { ...catalog, looks: new Map([["l", { id: "l", bundleDiscountPct: 5, requiredProductIds: ["p-odd"] }]]) },
    );
    // 1999 * 5 / 100 = 99.95 -> 100
    expect(half.discountCents).toBe(100);
    expect(half.totalCents).toBe(1899);
  });
});

describe("order schemas", () => {
  it("accepts valid COD and IBAN bodies", () => {
    expect(createOrderSchema.safeParse(validBody).success).toBe(true);
    expect(createOrderSchema.safeParse({ ...validBody, paymentMethod: "IBAN", dekontUrl: dekont }).success).toBe(true);
  });

  it("rejects IBAN without dekontUrl", () => {
    expect(createOrderSchema.safeParse({ ...validBody, paymentMethod: "IBAN" }).success).toBe(false);
  });

  it("rejects COD with dekontUrl", () => {
    expect(createOrderSchema.safeParse({ ...validBody, dekontUrl: dekont }).success).toBe(false);
  });

  it("rejects unknown keys", () => {
    expect(createOrderSchema.safeParse({ ...validBody, totalCents: 1 }).success).toBe(false);
    expect(createOrderItemSchema.safeParse({ variantId: "a", quantity: 1, priceCents: 1 }).success).toBe(false);
    expect(reuploadDekontSchema.safeParse({ dekontUrl: dekont, x: 1 }).success).toBe(false);
    expect(customerOrderPatchSchema.safeParse({ action: "CANCEL", x: 1 }).success).toBe(false);
  });

  it("enforces quantity bounds and item count", () => {
    expect(createOrderItemSchema.safeParse({ variantId: "a", quantity: 0 }).success).toBe(false);
    expect(createOrderItemSchema.safeParse({ variantId: "a", quantity: 11 }).success).toBe(false);
    expect(createOrderItemSchema.safeParse({ variantId: "a", quantity: 1.5 }).success).toBe(false);
    expect(createOrderItemSchema.safeParse({ variantId: "a", quantity: 10 }).success).toBe(true);
    expect(createOrderSchema.safeParse({ ...validBody, items: [] }).success).toBe(false);
  });

  it("validates the cancel patch", () => {
    expect(customerOrderPatchSchema.safeParse({ action: "CANCEL" }).success).toBe(true);
    expect(customerOrderPatchSchema.safeParse({ action: "SHIP" }).success).toBe(false);
  });
});
