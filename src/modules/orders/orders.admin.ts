import { z } from "zod/v4";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { writeOrderTrackingMirror } from "@/modules/orders/tracking-mirror";

type PaymentMethodValue = "COD" | "IBAN";
type PaymentStatusValue = "PENDING_COD" | "WAITING_REVIEW" | "PAID" | "REJECTED";
type OrderStatusValue = "PENDING" | "CONFIRMED" | "SHIPPED" | "DELIVERED" | "CANCELLED";

export type AdminOrderAction =
  | { action: "APPROVE_DEKONT" }
  | { action: "REJECT_DEKONT"; paymentNote?: string | undefined }
  | { action: "SET_STATUS"; orderStatus: "CONFIRMED" | "SHIPPED" | "DELIVERED" | "CANCELLED" };

export const adminOrderActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("APPROVE_DEKONT") }).strict(),
  z
    .object({
      action: z.literal("REJECT_DEKONT"),
      paymentNote: z.string().trim().max(500).optional(),
    })
    .strict(),
  z
    .object({
      action: z.literal("SET_STATUS"),
      orderStatus: z.enum(["CONFIRMED", "SHIPPED", "DELIVERED", "CANCELLED"]),
    })
    .strict(),
]);

export const ADMIN_ORDER_FILTERS = ["ALL", "WAITING_REVIEW", "PENDING", "SHIPPED"] as const;
export type AdminOrderFilter = (typeof ADMIN_ORDER_FILTERS)[number];

export class OrderTransitionError extends Error {
  readonly status = 409 as const;
  constructor(message: string) {
    super(message);
    this.name = "OrderTransitionError";
  }
}

export class OrderNotFoundError extends Error {
  readonly status = 404 as const;
  constructor() {
    super("Order not found");
    this.name = "OrderNotFoundError";
  }
}

export type AdminOrderItemDto = {
  id: string;
  productName: string;
  size: string;
  unitPriceCents: number;
  quantity: number;
  lookBundleId: string | null;
};

export type AdminOrderDto = {
  id: string;
  orderNumber: string;
  createdAt: string;
  updatedAt: string;
  customer: { id: string; email: string; name: string | null };
  paymentMethod: PaymentMethodValue;
  paymentStatus: PaymentStatusValue;
  orderStatus: OrderStatusValue;
  dekontUrl: string | null;
  paymentNote: string | null;
  stockRestored: boolean;
  subtotalCents: number;
  discountCents: number;
  totalCents: number;
  shipping: { name: string; phone: string; address: string; city: string };
  items: AdminOrderItemDto[];
};

export type AdminOrderTransitionInput = {
  paymentMethod: PaymentMethodValue;
  paymentStatus: PaymentStatusValue;
  orderStatus: OrderStatusValue;
  stockRestored: boolean;
};

export type AdminOrderTransitionResult = {
  paymentStatus: PaymentStatusValue;
  orderStatus: OrderStatusValue;
  paymentNote?: string | null;
  shouldRestoreStock: boolean;
};

/** One forward step at a time: PENDING -> CONFIRMED -> SHIPPED -> DELIVERED. */
const NEXT_STATUS: Record<OrderStatusValue, OrderStatusValue | null> = {
  PENDING: "CONFIRMED",
  CONFIRMED: "SHIPPED",
  SHIPPED: "DELIVERED",
  DELIVERED: null,
  CANCELLED: null,
};

/**
 * Pure state machine for admin order updates. Throws OrderTransitionError (409) on illegal moves.
 *
 * Decisions:
 * - APPROVE/REJECT only for IBAN + WAITING_REVIEW + orderStatus PENDING (a paid/confirmed order
 *   cannot be "rejected" afterwards; a REJECTED receipt must be re-uploaded by the customer first).
 * - APPROVE clears paymentNote (old rejection reason); REJECT stores the trimmed note or null.
 * - SET_STATUS forward moves are single steps; no backwards, no repeats, nothing out of DELIVERED/CANCELLED.
 * - IBAN orders need paymentStatus PAID for CONFIRMED/SHIPPED/DELIVERED.
 * - CANCELLED is allowed from PENDING/CONFIRMED/SHIPPED, and is an idempotent no-op on CANCELLED
 *   (shouldRestoreStock = !stockRestored, so a legacy cancelled order with unrestored stock is repaired).
 * - paymentStatus is never changed by SET_STATUS.
 */
export function computeAdminOrderTransition(
  current: AdminOrderTransitionInput,
  update: AdminOrderAction,
): AdminOrderTransitionResult {
  switch (update.action) {
    case "APPROVE_DEKONT":
    case "REJECT_DEKONT": {
      if (current.paymentMethod !== "IBAN") {
        throw new OrderTransitionError("Only IBAN orders have a dekont to review");
      }
      if (current.paymentStatus !== "WAITING_REVIEW") {
        throw new OrderTransitionError("Dekont is not waiting for review");
      }
      if (current.orderStatus !== "PENDING") {
        throw new OrderTransitionError("Only pending orders can have their dekont reviewed");
      }
      if (update.action === "APPROVE_DEKONT") {
        return {
          paymentStatus: "PAID",
          orderStatus: "CONFIRMED",
          paymentNote: null,
          shouldRestoreStock: false,
        };
      }
      const note = update.paymentNote?.trim();
      return {
        paymentStatus: "REJECTED",
        orderStatus: "PENDING",
        paymentNote: note ? note : null,
        shouldRestoreStock: false,
      };
    }
    case "SET_STATUS": {
      const target = update.orderStatus;
      if (target === "CANCELLED") {
        if (current.orderStatus === "DELIVERED") {
          throw new OrderTransitionError("A delivered order cannot be cancelled");
        }
        return {
          paymentStatus: current.paymentStatus,
          orderStatus: "CANCELLED",
          shouldRestoreStock: !current.stockRestored,
        };
      }
      if (current.orderStatus === "CANCELLED" || current.orderStatus === "DELIVERED") {
        throw new OrderTransitionError(`Order is ${current.orderStatus} and cannot change status`);
      }
      if (NEXT_STATUS[current.orderStatus] !== target) {
        throw new OrderTransitionError(
          `Cannot move order from ${current.orderStatus} to ${target}`,
        );
      }
      if (current.paymentMethod === "IBAN" && current.paymentStatus !== "PAID") {
        throw new OrderTransitionError("IBAN order must be PAID before it can progress");
      }
      return {
        paymentStatus: current.paymentStatus,
        orderStatus: target,
        shouldRestoreStock: false,
      };
    }
  }
}

const orderInclude = {
  items: true,
  user: { select: { id: true, email: true, name: true, firebaseUid: true } },
} satisfies Prisma.OrderInclude;

type OrderRow = Prisma.OrderGetPayload<{ include: typeof orderInclude }>;

function toDto(row: OrderRow): AdminOrderDto {
  return {
    id: row.id,
    orderNumber: row.orderNumber,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    customer: { id: row.user.id, email: row.user.email, name: row.user.name },
    paymentMethod: row.paymentMethod,
    paymentStatus: row.paymentStatus,
    orderStatus: row.orderStatus,
    dekontUrl: row.dekontUrl,
    paymentNote: row.paymentNote,
    stockRestored: row.stockRestored,
    subtotalCents: row.subtotalCents,
    discountCents: row.discountCents,
    totalCents: row.totalCents,
    shipping: {
      name: row.shippingName,
      phone: row.shippingPhone,
      address: row.shippingAddress,
      city: row.shippingCity,
    },
    items: row.items.map((it) => ({
      id: it.id,
      productName: it.productNameSnapshot,
      size: it.sizeSnapshot,
      unitPriceCents: it.unitPriceCents,
      quantity: it.quantity,
      lookBundleId: it.lookBundleId,
    })),
  };
}

function filterToWhere(filter: AdminOrderFilter): Prisma.OrderWhereInput {
  switch (filter) {
    case "WAITING_REVIEW":
      return { paymentStatus: "WAITING_REVIEW" };
    case "PENDING":
      return { orderStatus: "PENDING" };
    case "SHIPPED":
      return { orderStatus: "SHIPPED" };
    case "ALL":
      return {};
  }
}

export async function listAdminOrders(filter: AdminOrderFilter): Promise<AdminOrderDto[]> {
  const rows = await prisma.order.findMany({
    where: filterToWhere(filter),
    include: orderInclude,
    orderBy: { createdAt: "desc" },
  });
  return rows.map(toDto);
}

export async function getAdminOrder(id: string): Promise<AdminOrderDto | null> {
  const row = await prisma.order.findUnique({ where: { id }, include: orderInclude });
  return row ? toDto(row) : null;
}

export async function adminUpdateOrder(
  id: string,
  action: AdminOrderAction,
): Promise<AdminOrderDto> {
  const row = await prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id }, include: orderInclude });
    if (!order) throw new OrderNotFoundError();

    const next = computeAdminOrderTransition(
      {
        paymentMethod: order.paymentMethod,
        paymentStatus: order.paymentStatus,
        orderStatus: order.orderStatus,
        stockRestored: order.stockRestored,
      },
      action,
    );

    // Optimistic guard: the row must still be in the state we computed from.
    const where: Prisma.OrderWhereInput = {
      id,
      paymentStatus: order.paymentStatus,
      orderStatus: order.orderStatus,
      stockRestored: order.stockRestored,
    };
    const data: Prisma.OrderUpdateManyMutationInput = {
      paymentStatus: next.paymentStatus,
      orderStatus: next.orderStatus,
    };
    if (next.paymentNote !== undefined) data.paymentNote = next.paymentNote;
    if (next.shouldRestoreStock) data.stockRestored = true;

    const result = await tx.order.updateMany({ where, data });
    if (result.count !== 1) {
      throw new OrderTransitionError("Order was modified concurrently, please retry");
    }

    if (next.shouldRestoreStock) {
      for (const item of order.items) {
        await tx.productVariant.update({
          where: { id: item.variantId },
          data: { stock: { increment: item.quantity } },
        });
      }
    }

    const fresh = await tx.order.findUnique({ where: { id }, include: orderInclude });
    if (!fresh) throw new OrderNotFoundError();
    return fresh;
  });

  try {
    await writeOrderTrackingMirror({
      id: row.id,
      firebaseUid: row.user.firebaseUid,
      orderStatus: row.orderStatus,
      paymentStatus: row.paymentStatus,
      paymentNote: row.paymentNote,
    });
  } catch (err) {
    console.error("order tracking mirror failed", err);
  }

  return toDto(row);
}
