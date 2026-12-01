import { NextResponse } from "next/server";
import { z, ZodError } from "zod/v4";
import { requireAdmin, AuthError } from "@/modules/auth/auth.server";
import { ADMIN_ORDER_FILTERS, listAdminOrders } from "@/modules/orders/orders.admin";

const querySchema = z.object({ filter: z.enum(ADMIN_ORDER_FILTERS).default("ALL") }).strict();

export async function GET(req: Request) {
  try {
    await requireAdmin(req);
    const { searchParams } = new URL(req.url);
    const parsed = querySchema.parse({ filter: searchParams.get("filter") ?? undefined });
    const orders = await listAdminOrders(parsed.filter);
    return NextResponse.json({ orders });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    if (err instanceof ZodError) {
      return NextResponse.json({ error: "Invalid query", details: err.issues }, { status: 422 });
    }
    console.error(err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
