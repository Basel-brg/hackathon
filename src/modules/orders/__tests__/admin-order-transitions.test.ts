import { describe, expect, it, vi } from "vitest";

// Pure state-machine tests: keep DB and Firestore out of the module graph.
vi.mock("@/lib/prisma", () => ({ prisma: {} }));
vi.mock("@/modules/orders/tracking-mirror", () => ({ writeOrderTrackingMirror: async () => undefined }));
import {
  OrderTransitionError,
  adminOrderActionSchema,
  computeAdminOrderTransition,
} from "../orders.admin";

type Current = Parameters<typeof computeAdminOrderTransition>[0];

function order(overrides: Partial<Current> = {}): Current {
  return {
    paymentMethod: "IBAN",
    paymentStatus: "WAITING_REVIEW",
    orderStatus: "PENDING",
    stockRestored: false,
    ...overrides,
  };
}

function expectConflict(fn: () => unknown): void {
  try {
    fn();
  } catch (err) {
    expect(err).toBeInstanceOf(OrderTransitionError);
    if (err instanceof OrderTransitionError) expect(err.status).toBe(409);
    return;
  }
  throw new Error("expected OrderTransitionError");
}

describe("APPROVE_DEKONT", () => {
  it("sets PAID + CONFIRMED and clears the note", () => {
    const r = computeAdminOrderTransition(order(), { action: "APPROVE_DEKONT" });
    expect(r).toEqual({
      paymentStatus: "PAID",
      orderStatus: "CONFIRMED",
      paymentNote: null,
      shouldRestoreStock: false,
    });
  });
  it("rejects COD orders", () => {
    expectConflict(() =>
      computeAdminOrderTransition(order({ paymentMethod: "COD", paymentStatus: "PENDING_COD" }), {
        action: "APPROVE_DEKONT",
      }),
    );
  });
  it("rejects when not WAITING_REVIEW", () => {
    for (const paymentStatus of ["PAID", "REJECTED", "PENDING_COD"] as const) {
      expectConflict(() =>
        computeAdminOrderTransition(order({ paymentStatus }), { action: "APPROVE_DEKONT" }),
      );
    }
  });
  it("rejects when the order is cancelled", () => {
    expectConflict(() =>
      computeAdminOrderTransition(order({ orderStatus: "CANCELLED" }), { action: "APPROVE_DEKONT" }),
    );
  });
});

describe("REJECT_DEKONT", () => {
  it("sets REJECTED, keeps PENDING, stores note, does not restore stock", () => {
    const r = computeAdminOrderTransition(order(), {
      action: "REJECT_DEKONT",
      paymentNote: "Blurry receipt",
    });
    expect(r).toEqual({
      paymentStatus: "REJECTED",
      orderStatus: "PENDING",
      paymentNote: "Blurry receipt",
      shouldRestoreStock: false,
    });
  });
  it("stores null when no note is given", () => {
    const r = computeAdminOrderTransition(order(), { action: "REJECT_DEKONT" });
    expect(r.paymentNote).toBeNull();
    expect(r.orderStatus).toBe("PENDING");
  });
  it("is only allowed from WAITING_REVIEW on IBAN orders", () => {
    expectConflict(() =>
      computeAdminOrderTransition(order({ paymentStatus: "PAID", orderStatus: "CONFIRMED" }), {
        action: "REJECT_DEKONT",
      }),
    );
    expectConflict(() =>
      computeAdminOrderTransition(order({ paymentStatus: "REJECTED" }), { action: "REJECT_DEKONT" }),
    );
    expectConflict(() =>
      computeAdminOrderTransition(order({ paymentMethod: "COD", paymentStatus: "PENDING_COD" }), {
        action: "REJECT_DEKONT",
      }),
    );
  });
});

describe("SET_STATUS forward flow", () => {
  it("blocks IBAN orders that are not PAID from CONFIRMED/SHIPPED/DELIVERED", () => {
    for (const paymentStatus of ["WAITING_REVIEW", "REJECTED"] as const) {
      for (const orderStatus of ["CONFIRMED", "SHIPPED", "DELIVERED"] as const) {
        expectConflict(() =>
          computeAdminOrderTransition(order({ paymentStatus }), { action: "SET_STATUS", orderStatus }),
        );
      }
    }
  });
  it("allows paid IBAN order to ship and deliver", () => {
    const shipped = computeAdminOrderTransition(
      order({ paymentStatus: "PAID", orderStatus: "CONFIRMED" }),
      { action: "SET_STATUS", orderStatus: "SHIPPED" },
    );
    expect(shipped.orderStatus).toBe("SHIPPED");
    expect(shipped.paymentStatus).toBe("PAID");
    const delivered = computeAdminOrderTransition(
      order({ paymentStatus: "PAID", orderStatus: "SHIPPED" }),
      { action: "SET_STATUS", orderStatus: "DELIVERED" },
    );
    expect(delivered.orderStatus).toBe("DELIVERED");
  });
  it("COD order can go PENDING -> CONFIRMED -> SHIPPED -> DELIVERED", () => {
    let cur = order({ paymentMethod: "COD", paymentStatus: "PENDING_COD" });
    for (const orderStatus of ["CONFIRMED", "SHIPPED", "DELIVERED"] as const) {
      const r = computeAdminOrderTransition(cur, { action: "SET_STATUS", orderStatus });
      expect(r.orderStatus).toBe(orderStatus);
      expect(r.paymentStatus).toBe("PENDING_COD");
      expect(r.shouldRestoreStock).toBe(false);
      cur = { ...cur, orderStatus: r.orderStatus };
    }
  });
  it("does not skip steps forward", () => {
    expectConflict(() =>
      computeAdminOrderTransition(order({ paymentMethod: "COD", paymentStatus: "PENDING_COD" }), {
        action: "SET_STATUS",
        orderStatus: "SHIPPED",
      }),
    );
  });
  it("does not go backwards or repeat the same status", () => {
    const cod = { paymentMethod: "COD", paymentStatus: "PENDING_COD" } as const;
    expectConflict(() =>
      computeAdminOrderTransition(order({ ...cod, orderStatus: "DELIVERED" }), {
        action: "SET_STATUS",
        orderStatus: "SHIPPED",
      }),
    );
    expectConflict(() =>
      computeAdminOrderTransition(order({ ...cod, orderStatus: "SHIPPED" }), {
        action: "SET_STATUS",
        orderStatus: "CONFIRMED",
      }),
    );
    expectConflict(() =>
      computeAdminOrderTransition(order({ ...cod, orderStatus: "SHIPPED" }), {
        action: "SET_STATUS",
        orderStatus: "SHIPPED",
      }),
    );
  });
  it("no transitions out of CANCELLED or DELIVERED", () => {
    const cod = { paymentMethod: "COD", paymentStatus: "PENDING_COD" } as const;
    for (const orderStatus of ["CONFIRMED", "SHIPPED", "DELIVERED"] as const) {
      expectConflict(() =>
        computeAdminOrderTransition(order({ ...cod, orderStatus: "CANCELLED" }), {
          action: "SET_STATUS",
          orderStatus,
        }),
      );
    }
    expectConflict(() =>
      computeAdminOrderTransition(order({ ...cod, orderStatus: "DELIVERED" }), {
        action: "SET_STATUS",
        orderStatus: "CONFIRMED",
      }),
    );
  });
});

describe("SET_STATUS CANCELLED", () => {
  it("restores stock the first time", () => {
    const r = computeAdminOrderTransition(order({ stockRestored: false }), {
      action: "SET_STATUS",
      orderStatus: "CANCELLED",
    });
    expect(r.orderStatus).toBe("CANCELLED");
    expect(r.shouldRestoreStock).toBe(true);
    expect(r.paymentStatus).toBe("WAITING_REVIEW");
  });
  it("does not restore twice (idempotent re-cancel)", () => {
    const r = computeAdminOrderTransition(
      order({ orderStatus: "CANCELLED", stockRestored: true }),
      { action: "SET_STATUS", orderStatus: "CANCELLED" },
    );
    expect(r.orderStatus).toBe("CANCELLED");
    expect(r.shouldRestoreStock).toBe(false);
  });
  it("re-cancel with stockRestored=false still restores (repair)", () => {
    const r = computeAdminOrderTransition(
      order({ orderStatus: "CANCELLED", stockRestored: false }),
      { action: "SET_STATUS", orderStatus: "CANCELLED" },
    );
    expect(r.shouldRestoreStock).toBe(true);
  });
  it("can cancel CONFIRMED and SHIPPED orders", () => {
    for (const orderStatus of ["CONFIRMED", "SHIPPED"] as const) {
      const r = computeAdminOrderTransition(order({ paymentStatus: "PAID", orderStatus }), {
        action: "SET_STATUS",
        orderStatus: "CANCELLED",
      });
      expect(r.shouldRestoreStock).toBe(true);
    }
  });
  it("cannot cancel a DELIVERED order", () => {
    expectConflict(() =>
      computeAdminOrderTransition(order({ paymentStatus: "PAID", orderStatus: "DELIVERED" }), {
        action: "SET_STATUS",
        orderStatus: "CANCELLED",
      }),
    );
  });
  it("approve/reject are blocked on cancelled orders", () => {
    expectConflict(() =>
      computeAdminOrderTransition(order({ orderStatus: "CANCELLED" }), { action: "REJECT_DEKONT" }),
    );
  });
});

describe("adminOrderActionSchema", () => {
  it("accepts valid actions", () => {
    expect(adminOrderActionSchema.safeParse({ action: "APPROVE_DEKONT" }).success).toBe(true);
    expect(
      adminOrderActionSchema.safeParse({ action: "REJECT_DEKONT", paymentNote: "x" }).success,
    ).toBe(true);
    expect(
      adminOrderActionSchema.safeParse({ action: "SET_STATUS", orderStatus: "SHIPPED" }).success,
    ).toBe(true);
  });
  it("rejects unknown fields, bad statuses, long notes", () => {
    expect(adminOrderActionSchema.safeParse({ action: "APPROVE_DEKONT", x: 1 }).success).toBe(false);
    expect(
      adminOrderActionSchema.safeParse({ action: "SET_STATUS", orderStatus: "PENDING" }).success,
    ).toBe(false);
    expect(
      adminOrderActionSchema.safeParse({ action: "REJECT_DEKONT", paymentNote: "a".repeat(501) })
        .success,
    ).toBe(false);
    expect(adminOrderActionSchema.safeParse({ action: "NOPE" }).success).toBe(false);
  });
});
