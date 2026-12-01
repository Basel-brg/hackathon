import { NextResponse } from "next/server";
import { ZodError } from "zod/v4";
import { AuthError, requireAdmin } from "@/modules/auth/auth.server";
import { CatalogError, deleteOrArchiveProduct, updateProduct } from "@/modules/catalog/catalog.admin";
import { productUpdateSchema } from "@/modules/catalog/catalog.schemas";

function errorResponse(e: unknown): NextResponse {
  if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: e.status });
  if (e instanceof CatalogError) return NextResponse.json({ error: e.message }, { status: e.status });
  if (e instanceof ZodError) {
    return NextResponse.json({ error: "Validation failed", details: e.issues }, { status: 422 });
  }
  console.error(e);
  return NextResponse.json({ error: "Internal server error" }, { status: 500 });
}

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    await requireAdmin(req);
    const { id } = await ctx.params;
    const body: unknown = await req.json().catch(() => null);
    const parsed = productUpdateSchema.parse(body);
    const product = await updateProduct(id, parsed);
    return NextResponse.json({ product });
  } catch (e) {
    return errorResponse(e);
  }
}

export async function DELETE(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    await requireAdmin(req);
    const { id } = await ctx.params;
    const result = await deleteOrArchiveProduct(id);
    return NextResponse.json({ result });
  } catch (e) {
    return errorResponse(e);
  }
}
