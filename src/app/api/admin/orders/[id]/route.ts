import { NextResponse } from "next/server";
import { ZodError } from "zod/v4";
import { requireAdmin, AuthError } from "@/modules/auth/auth.server";
import {
  OrderNotFoundError,
  OrderTransitionError,
  adminOrderActionSchema,
  adminUpdateOrder,
  getAdminOrder,
} from "@/modules/orders/orders.admin";

type Ctx = { params: Promise<{ id: string }> };

function errorResponse(err: unknown): NextResponse {
  if (err instanceof AuthError) {
    return NextResponse.json({ error: err.message }, { status: err.status });
  }
  if (err instanceof OrderTransitionError) {
    return NextResponse.json({ error: err.message }, { status: 409 });
  }
  if (err instanceof OrderNotFoundError) {
    return NextResponse.json({ error: err.message }, { status: 404 });
  }
  if (err instanceof ZodError) {
    return NextResponse.json({ error: "Invalid request", details: err.issues }, { status: 422 });
  }
  console.error(err);
  return NextResponse.json({ error: "Internal server error" }, { status: 500 });
}

export async function GET(req: Request, ctx: Ctx) {
  try {
    await requireAdmin(req);
    const { id } = await ctx.params;
    const order = await getAdminOrder(id);
    if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 });
    return NextResponse.json({ order });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function PATCH(req: Request, ctx: Ctx) {
  try {
    await requireAdmin(req);
    const { id } = await ctx.params;
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 422 });
    }
    const parsed = adminOrderActionSchema.parse(body);
    const order = await adminUpdateOrder(id, parsed);
    return NextResponse.json({ order });
  } catch (err) {
    return errorResponse(err);
  }
}
