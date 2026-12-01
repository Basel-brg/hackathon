import { getAdminFirestore } from "@/lib/firebase-admin";

export interface OrderTrackingMirrorInput {
  id: string;
  orderNumber?: string;
  firebaseUid: string;
  orderStatus: "PENDING" | "CONFIRMED" | "SHIPPED" | "DELIVERED" | "CANCELLED";
  paymentMethod?: "COD" | "IBAN";
  paymentStatus: "PENDING_COD" | "WAITING_REVIEW" | "PAID" | "REJECTED";
  paymentNote: string | null;
}

export async function writeOrderTrackingMirror(
  order: OrderTrackingMirrorInput,
): Promise<void> {
  const db = getAdminFirestore();
  const payload: Record<string, string | null> = {
    orderId: order.id,
    firebaseUid: order.firebaseUid,
    orderStatus: order.orderStatus,
    paymentStatus: order.paymentStatus,
    paymentNote: order.paymentNote,
    updatedAt: new Date().toISOString(),
  };

  if (order.orderNumber !== undefined) {
    payload.orderNumber = order.orderNumber;
  }
  if (order.paymentMethod !== undefined) {
    payload.paymentMethod = order.paymentMethod;
  }

  await db.collection("order_tracking").doc(order.id).set(payload, { merge: true });
}
