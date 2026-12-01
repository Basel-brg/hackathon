import { NextResponse } from "next/server";
import { ZodError } from "zod/v4";
import { AuthError, requireAdmin } from "@/modules/auth/auth.server";
import { CatalogError, createProduct, listAdminProducts } from "@/modules/catalog/catalog.admin";
import { adminProductListQuerySchema, productCreateSchema } from "@/modules/catalog/catalog.schemas";

function errorResponse(e: unknown): NextResponse {
  if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: e.status });
  if (e instanceof CatalogError) return NextResponse.json({ error: e.message }, { status: e.status });
  if (e instanceof ZodError) {
    return NextResponse.json({ error: "Validation failed", details: e.issues }, { status: 422 });
  }
  console.error(e);
  return NextResponse.json({ error: "Internal server error" }, { status: 500 });
}

export async function GET(req: Request) {
  try {
    await requireAdmin(req);
    const params = new URL(req.url).searchParams;
    const query: { q?: string; category?: string } = {};
    const q = params.get("q");
    const category = params.get("category");
    if (q) query.q = q;
    if (category) query.category = category;
    const parsed = adminProductListQuerySchema.parse(query);
    const products = await listAdminProducts(parsed);
    return NextResponse.json({ products });
  } catch (e) {
    return errorResponse(e);
  }
}

export async function POST(req: Request) {
  try {
    await requireAdmin(req);
    const body: unknown = await req.json().catch(() => null);
    const parsed = productCreateSchema.parse(body);
    const product = await createProduct(parsed);
    return NextResponse.json({ product }, { status: 201 });
  } catch (e) {
    return errorResponse(e);
  }
}
