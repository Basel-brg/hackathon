import { NextResponse } from "next/server";
import { AuthError, requireAuth } from "@/modules/auth/auth.server";
import { OrderNotFoundError, reuploadDekont } from "@/modules/orders/orders.customer";
import { OrderConflictError, OrderValidationError } from "@/modules/orders/orders.pricing";
import { reuploadDekontSchema } from "@/modules/orders/orders.schemas";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, ctx: Ctx) {
  try {
    const user = await requireAuth(req);
    const { id } = await ctx.params;
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 422 });
    }
    const parsed = reuploadDekontSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request", details: parsed.error.issues }, { status: 422 });
    }
    const order = await reuploadDekont(user, id, parsed.data.dekontUrl);
    return NextResponse.json({ order });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    if (err instanceof OrderNotFoundError) {
      return NextResponse.json({ error: err.message }, { status: 404 });
    }
    if (err instanceof OrderConflictError || err instanceof OrderValidationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error(err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
