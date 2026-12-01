import { describe, expect, it } from "vitest";
import {
  adminProductListQuerySchema,
  lookCreateSchema,
  lookUpdateSchema,
  productCreateSchema,
  productUpdateSchema,
} from "../catalog.schemas";

const UUID_A = "11111111-1111-4111-8111-111111111111";
const UUID_B = "22222222-2222-4222-8222-222222222222";

const validProduct = {
  slug: "oversized-hoodie",
  name: "Oversized Hoodie",
  description: "Heavy fleece.",
  category: "HOODIE",
  priceCents: 4900,
  imageUrl: "https://example.com/a.png",
  variants: [
    { size: "S", stock: 3 },
    { size: "M", stock: 0 },
  ],
};

const validLook = {
  slug: "studio-day",
  title: "01 · Studio Day",
  modelImageUrl: "https://example.com/model.png",
  items: [
    { productId: UUID_A, pinX: 10, pinY: 20 },
    { productId: UUID_B, pinX: 50.5, pinY: 90 },
  ],
};

describe("productCreateSchema", () => {
  it("accepts a valid product and applies defaults", () => {
    const r = productCreateSchema.safeParse(validProduct);
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.isActive).toBe(true);
      expect(r.data.secondaryImageUrls).toEqual([]);
    }
  });

  it("rejects unknown keys", () => {
    expect(productCreateSchema.safeParse({ ...validProduct, hacker: 1 }).success).toBe(false);
  });

  it("rejects unknown keys inside variants", () => {
    const r = productCreateSchema.safeParse({
      ...validProduct,
      variants: [{ size: "S", stock: 1, extra: true }],
    });
    expect(r.success).toBe(false);
  });

  it("rejects negative stock", () => {
    const r = productCreateSchema.safeParse({ ...validProduct, variants: [{ size: "S", stock: -1 }] });
    expect(r.success).toBe(false);
  });

  it("rejects non-integer stock", () => {
    const r = productCreateSchema.safeParse({ ...validProduct, variants: [{ size: "S", stock: 1.5 }] });
    expect(r.success).toBe(false);
  });

  it("rejects duplicate sizes", () => {
    const r = productCreateSchema.safeParse({
      ...validProduct,
      variants: [
        { size: "M", stock: 1 },
        { size: "M", stock: 2 },
      ],
    });
    expect(r.success).toBe(false);
  });

  it("rejects empty variants", () => {
    expect(productCreateSchema.safeParse({ ...validProduct, variants: [] }).success).toBe(false);
  });

  it.each([0, -5, 12.5])("rejects priceCents %s", (priceCents) => {
    expect(productCreateSchema.safeParse({ ...validProduct, priceCents }).success).toBe(false);
  });

  it.each(["Bad Slug", "UPPER", "a_b", "-a", "a-", "a--b", ""])("rejects slug %j", (slug) => {
    expect(productCreateSchema.safeParse({ ...validProduct, slug }).success).toBe(false);
  });

  it("rejects bad category and bad image url", () => {
    expect(productCreateSchema.safeParse({ ...validProduct, category: "HAT" }).success).toBe(false);
    expect(productCreateSchema.safeParse({ ...validProduct, imageUrl: "nope" }).success).toBe(false);
  });

  it("trims sizes", () => {
    const r = productCreateSchema.safeParse({ ...validProduct, variants: [{ size: " XL ", stock: 1 }] });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.variants[0]?.size).toBe("XL");
  });
});

describe("productUpdateSchema", () => {
  it("accepts partial input without applying defaults", () => {
    const r = productUpdateSchema.safeParse({ name: "New" });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data).toEqual({ name: "New" });
  });

  it("rejects unknown keys", () => {
    expect(productUpdateSchema.safeParse({ name: "x", foo: 1 }).success).toBe(false);
  });

  it("still rejects duplicate sizes and negative stock when variants present", () => {
    expect(
      productUpdateSchema.safeParse({
        variants: [
          { size: "S", stock: 1 },
          { size: "S", stock: 1 },
        ],
      }).success,
    ).toBe(false);
    expect(productUpdateSchema.safeParse({ variants: [{ size: "S", stock: -2 }] }).success).toBe(false);
  });
});

describe("lookCreateSchema", () => {
  it("accepts a valid look and defaults bundleDiscountPct to 10", () => {
    const r = lookCreateSchema.safeParse(validLook);
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.bundleDiscountPct).toBe(10);
      expect(r.data.subtitle).toBe("");
      expect(r.data.sortOrder).toBe(0);
      expect(r.data.isActive).toBe(true);
      expect(r.data.items[0]?.sortOrder).toBe(0);
    }
  });

  it("rejects unknown keys", () => {
    expect(lookCreateSchema.safeParse({ ...validLook, x: 1 }).success).toBe(false);
  });

  it.each([-1, 91, 10.5])("rejects bundleDiscountPct %s", (bundleDiscountPct) => {
    expect(lookCreateSchema.safeParse({ ...validLook, bundleDiscountPct }).success).toBe(false);
  });

  it.each([-0.1, 100.1])("rejects pinX %s", (pinX) => {
    const r = lookCreateSchema.safeParse({ ...validLook, items: [{ productId: UUID_A, pinX, pinY: 5 }] });
    expect(r.success).toBe(false);
  });

  it.each([-1, 101])("rejects pinY %s", (pinY) => {
    const r = lookCreateSchema.safeParse({ ...validLook, items: [{ productId: UUID_A, pinX: 5, pinY }] });
    expect(r.success).toBe(false);
  });

  it("accepts pin boundaries 0 and 100", () => {
    const r = lookCreateSchema.safeParse({ ...validLook, items: [{ productId: UUID_A, pinX: 0, pinY: 100 }] });
    expect(r.success).toBe(true);
  });

  it("rejects duplicate productIds", () => {
    const r = lookCreateSchema.safeParse({
      ...validLook,
      items: [
        { productId: UUID_A, pinX: 1, pinY: 1 },
        { productId: UUID_A, pinX: 2, pinY: 2 },
      ],
    });
    expect(r.success).toBe(false);
  });

  it("rejects empty items and non-uuid productId", () => {
    expect(lookCreateSchema.safeParse({ ...validLook, items: [] }).success).toBe(false);
    expect(
      lookCreateSchema.safeParse({ ...validLook, items: [{ productId: "abc", pinX: 1, pinY: 1 }] }).success,
    ).toBe(false);
  });
});

describe("lookUpdateSchema", () => {
  it("accepts partial input without defaults", () => {
    const r = lookUpdateSchema.safeParse({ title: "T" });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data).toEqual({ title: "T" });
  });

  it("rejects unknown keys", () => {
    expect(lookUpdateSchema.safeParse({ title: "T", zzz: 1 }).success).toBe(false);
  });

  it("still rejects duplicate productIds and out-of-range discount", () => {
    expect(
      lookUpdateSchema.safeParse({
        items: [
          { productId: UUID_A, pinX: 1, pinY: 1 },
          { productId: UUID_A, pinX: 2, pinY: 2 },
        ],
      }).success,
    ).toBe(false);
    expect(lookUpdateSchema.safeParse({ bundleDiscountPct: 95 }).success).toBe(false);
  });
});

describe("adminProductListQuerySchema", () => {
  it("accepts empty, q and category; rejects unknown", () => {
    expect(adminProductListQuerySchema.safeParse({}).success).toBe(true);
    expect(adminProductListQuerySchema.safeParse({ q: "hood", category: "TEE" }).success).toBe(true);
    expect(adminProductListQuerySchema.safeParse({ category: "HAT" }).success).toBe(false);
    expect(adminProductListQuerySchema.safeParse({ nope: 1 }).success).toBe(false);
  });
});
