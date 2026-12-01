import { NextResponse } from "next/server";
import { AuthError, requireAuth } from "@/modules/auth/auth.server";
import { createOrder, listMyOrders } from "@/modules/orders/orders.customer";
import { OrderConflictError, OrderValidationError } from "@/modules/orders/orders.pricing";
import { createOrderSchema } from "@/modules/orders/orders.schemas";

export async function POST(req: Request) {
  try {
    const user = await requireAuth(req);
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 422 });
    }
    const parsed = createOrderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid order", details: parsed.error.issues }, { status: 422 });
    }
    const order = await createOrder(user, parsed.data);
    return NextResponse.json({ order }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    if (err instanceof OrderConflictError || err instanceof OrderValidationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error(err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function GET(req: Request) {
  try {
    const user = await requireAuth(req);
    const orders = await listMyOrders(user.id);
    return NextResponse.json({ orders });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error(err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
