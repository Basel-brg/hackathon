import { NextResponse } from "next/server";
import { AuthError, requireAuth } from "@/modules/auth/auth.server";
import {
  AccountConflictError,
  AccountNotFoundError,
  deleteAddress,
  updateAddress,
} from "@/modules/account/account.server";
import { addressPatchSchema } from "@/modules/account/account.schemas";

type Ctx = { params: Promise<{ id: string }> };

function errorResponse(err: unknown): NextResponse {
  if (err instanceof AuthError || err instanceof AccountNotFoundError || err instanceof AccountConflictError) {
    return NextResponse.json({ error: err.message }, { status: err.status });
  }
  console.error(err);
  return NextResponse.json({ error: "Internal server error" }, { status: 500 });
}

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
    const parsed = addressPatchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request", details: parsed.error.issues }, { status: 422 });
    }
    const address = await updateAddress(user.id, id, parsed.data);
    return NextResponse.json({ address });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function DELETE(req: Request, ctx: Ctx) {
  try {
    const user = await requireAuth(req);
    const { id } = await ctx.params;
    await deleteAddress(user.id, id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return errorResponse(err);
  }
}
