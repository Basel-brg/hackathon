export type PaymentMethod = "COD" | "IBAN";
export type PaymentStatus = "PENDING_COD" | "WAITING_REVIEW" | "PAID" | "REJECTED";
export type OrderStatus = "PENDING" | "CONFIRMED" | "SHIPPED" | "DELIVERED" | "CANCELLED";
export interface OrderItemDto { id: string; productId: string; productName: string; size: string; unitPriceCents: number; quantity: number; lookBundleId: string | null }
export interface OrderDto {
  id: string; orderNumber: string; createdAt: string; updatedAt: string;
  paymentMethod: PaymentMethod; paymentStatus: PaymentStatus; orderStatus: OrderStatus;
  dekontUrl: string | null; paymentNote: string | null;
  subtotalCents: number; discountCents: number; totalCents: number;
  shipping: { name: string; phone: string; address: string; city: string };
  items: OrderItemDto[];
}
export interface OrderTrackingMirrorDoc { orderId: string; orderNumber: string; firebaseUid: string; orderStatus: OrderStatus; paymentMethod: PaymentMethod; paymentStatus: PaymentStatus; paymentNote: string | null; updatedAt: string }
