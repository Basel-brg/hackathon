import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type { AppUser } from "@/modules/auth/auth.types";
import { writeOrderTrackingMirror } from "@/modules/orders/tracking-mirror";
import {
  OrderConflictError,
  OrderValidationError,
  computeAuthoritativeOrder,
  type CatalogLook,
  type CatalogVariant,
} from "./orders.pricing";
import type { CreateOrderInput } from "./orders.schemas";
import type { OrderDto } from "./orders.types";

export class OrderNotFoundError extends Error {
  readonly status = 404 as const;
  constructor() {
    super("Order not found");
    this.name = "OrderNotFoundError";
  }
}

const orderInclude = { items: { orderBy: { id: "asc" } } } satisfies Prisma.OrderInclude;
type OrderRow = Prisma.OrderGetPayload<{ include: typeof orderInclude }>;

const DEKONT_HOSTS = ["firebasestorage.googleapis.com", "storage.googleapis.com"];

export function isOwnedDekontUrl(url: string, firebaseUid: string): boolean {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }
  if (parsed.protocol !== "https:" || !DEKONT_HOSTS.includes(parsed.hostname)) {
    return false;
  }
  const prefix = `private/dekonts/${firebaseUid}/`;
  let decoded: string;
  try {
    decoded = decodeURIComponent(parsed.pathname);
  } catch {
    return false;
  }
  if (decoded.includes("..")) return false;
  if (parsed.hostname === "firebasestorage.googleapis.com") {
    // /v0/b/{bucket}/o/{encoded object path}
    const marker = "/o/";
    const idx = decoded.indexOf(marker);
    return idx !== -1 && decoded.slice(idx + marker.length).startsWith(prefix);
  }
  // /{bucket}/{object path}
  const segments = decoded.split("/").filter((s) => s.length > 0);
  return segments.slice(1).join("/").startsWith(prefix);
}

function assertDekontOwnership(url: string, user: AppUser): void {
  if (!isOwnedDekontUrl(url, user.firebaseUid)) {
    throw new OrderValidationError("Invalid dekont URL");
  }
}

export function toOrderDto(row: OrderRow): OrderDto {
  return {
    id: row.id,
    orderNumber: row.orderNumber,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    paymentMethod: row.paymentMethod,
    paymentStatus: row.paymentStatus,
    orderStatus: row.orderStatus,
    dekontUrl: row.dekontUrl,
    paymentNote: row.paymentNote,
    subtotalCents: row.subtotalCents,
    discountCents: row.discountCents,
    totalCents: row.totalCents,
    shipping: {
      name: row.shippingName,
      phone: row.shippingPhone,
      address: row.shippingAddress,
      city: row.shippingCity,
    },
    items: row.items.map((item) => ({
      id: item.id,
      productId: item.productId,
      productName: item.productNameSnapshot,
      size: item.sizeSnapshot,
      unitPriceCents: item.unitPriceCents,
      quantity: item.quantity,
      lookBundleId: item.lookBundleId,
    })),
  };
}

async function mirror(user: AppUser, order: OrderRow): Promise<void> {
  try {
    await writeOrderTrackingMirror({
      id: order.id,
      orderNumber: order.orderNumber,
      firebaseUid: user.firebaseUid,
      orderStatus: order.orderStatus,
      paymentMethod: order.paymentMethod,
      paymentStatus: order.paymentStatus,
      paymentNote: order.paymentNote,
    });
  } catch (err) {
    console.error("order tracking mirror failed", err);
  }
}

function isUniqueViolation(err: unknown): boolean {
  return err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002";
}

async function createOrderOnce(user: AppUser, input: CreateOrderInput): Promise<OrderRow> {
  return prisma.$transaction(async (tx) => {
    const variantIds = [...new Set(input.items.map((i) => i.variantId))];
    const variantRows = await tx.productVariant.findMany({
      where: { id: { in: variantIds }, product: { isActive: true } },
      include: { product: true },
    });
    const variants = new Map<string, CatalogVariant>();
    for (const v of variantRows) {
      variants.set(v.id, {
        id: v.id,
        productId: v.productId,
        size: v.size,
        stock: v.stock,
        priceCents: v.product.priceCents,
        productName: v.product.name,
      });
    }

    const lookIds = [
      ...new Set(
        input.items.flatMap((i) => (i.lookBundleId === undefined ? [] : [i.lookBundleId])),
      ),
    ];
    const lookRows =
      lookIds.length === 0
        ? []
        : await tx.look.findMany({
            where: { id: { in: lookIds }, isActive: true },
            include: { items: { include: { product: true } } },
          });
    const looks = new Map<string, CatalogLook>();
    for (const l of lookRows) {
      looks.set(l.id, {
        id: l.id,
        bundleDiscountPct: l.bundleDiscountPct,
        requiredProductIds: [
          ...new Set(l.items.filter((li) => li.product.isActive).map((li) => li.productId)),
        ],
      });
    }

    const priced = computeAuthoritativeOrder(input.items, { variants, looks });

    for (const [variantId, qty] of priced.stockDecrements) {
      const res = await tx.productVariant.updateMany({
        where: { id: variantId, stock: { gte: qty } },
        data: { stock: { decrement: qty } },
      });
      if (res.count !== 1) {
        const v = variants.get(variantId);
        throw new OrderConflictError(
          v ? `Out of stock: ${v.productName} (${v.size})` : "Out of stock",
        );
      }
    }

    const existing = await tx.order.count();
    return tx.order.create({
      data: {
        orderNumber: `SLY-${1001 + existing}`,
        userId: user.id,
        paymentMethod: input.paymentMethod,
        paymentStatus: input.paymentMethod === "COD" ? "PENDING_COD" : "WAITING_REVIEW",
        orderStatus: "PENDING",
        dekontUrl: input.paymentMethod === "IBAN" ? (input.dekontUrl ?? null) : null,
        subtotalCents: priced.subtotalCents,
        discountCents: priced.discountCents,
        totalCents: priced.totalCents,
        shippingName: input.shippingName,
        shippingPhone: input.shippingPhone,
        shippingAddress: input.shippingAddress,
        shippingCity: input.shippingCity,
        items: {
          create: priced.lines.map((line) => ({
            productId: line.productId,
            variantId: line.variantId,
            productNameSnapshot: line.productName,
            sizeSnapshot: line.size,
            unitPriceCents: line.unitPriceCents,
            quantity: line.quantity,
            lookBundleId: line.lookBundleId,
          })),
        },
      },
      include: orderInclude,
    });
  });
}

export async function createOrder(user: AppUser, input: CreateOrderInput): Promise<OrderDto> {
  if (input.dekontUrl !== undefined) {
    assertDekontOwnership(input.dekontUrl, user);
  }
  let lastError: unknown;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const order = await createOrderOnce(user, input);
      await mirror(user, order);
      return toOrderDto(order);
    } catch (err) {
      if (isUniqueViolation(err)) {
        lastError = err;
        continue;
      }
      throw err;
    }
  }
  throw lastError instanceof Error ? lastError : new Error("Could not allocate order number");
}

export async function listMyOrders(userId: string): Promise<OrderDto[]> {
  const rows = await prisma.order.findMany({
    where: { userId },
    include: orderInclude,
    orderBy: { createdAt: "desc" },
  });
  return rows.map(toOrderDto);
}

export async function getMyOrder(userId: string, id: string): Promise<OrderDto | null> {
  const row = await prisma.order.findFirst({ where: { id, userId }, include: orderInclude });
  return row ? toOrderDto(row) : null;
}

export async function cancelMyOrder(user: AppUser, id: string): Promise<OrderDto> {
  const updated = await prisma.$transaction(async (tx) => {
    const order = await tx.order.findFirst({
      where: { id, userId: user.id },
      include: orderInclude,
    });
    if (!order) throw new OrderNotFoundError();
    if (order.orderStatus !== "PENDING") {
      throw new OrderConflictError("Only pending orders can be cancelled");
    }
    const guard = await tx.order.updateMany({
      where: { id, userId: user.id, stockRestored: false, orderStatus: "PENDING" },
      data: { orderStatus: "CANCELLED", stockRestored: true },
    });
    if (guard.count !== 1) {
      throw new OrderConflictError("Only pending orders can be cancelled");
    }
    for (const item of order.items) {
      await tx.productVariant.update({
        where: { id: item.variantId },
        data: { stock: { increment: item.quantity } },
      });
    }
    return tx.order.findUniqueOrThrow({ where: { id }, include: orderInclude });
  });
  await mirror(user, updated);
  return toOrderDto(updated);
}

export async function reuploadDekont(user: AppUser, id: string, url: string): Promise<OrderDto> {
  assertDekontOwnership(url, user);
  const order = await prisma.order.findFirst({ where: { id, userId: user.id } });
  if (!order) throw new OrderNotFoundError();
  const res = await prisma.order.updateMany({
    where: {
      id,
      userId: user.id,
      paymentMethod: "IBAN",
      paymentStatus: "REJECTED",
      orderStatus: "PENDING",
    },
    data: { dekontUrl: url, paymentStatus: "WAITING_REVIEW", paymentNote: null },
  });
  if (res.count !== 1) {
    throw new OrderConflictError("Dekont can only be re-uploaded for a rejected IBAN payment");
  }
  const updated = await prisma.order.findUniqueOrThrow({ where: { id }, include: orderInclude });
  await mirror(user, updated);
  return toOrderDto(updated);
}
