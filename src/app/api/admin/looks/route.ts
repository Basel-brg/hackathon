import { NextResponse } from "next/server";
import { ZodError } from "zod/v4";
import { AuthError, requireAdmin } from "@/modules/auth/auth.server";
import { CatalogError, createLook, listAdminLooks } from "@/modules/catalog/catalog.admin";
import { lookCreateSchema } from "@/modules/catalog/catalog.schemas";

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
    const looks = await listAdminLooks();
    return NextResponse.json({ looks });
  } catch (e) {
    return errorResponse(e);
  }
}

export async function POST(req: Request) {
  try {
    await requireAdmin(req);
    const body: unknown = await req.json().catch(() => null);
    const parsed = lookCreateSchema.parse(body);
    const look = await createLook(parsed);
    return NextResponse.json({ look }, { status: 201 });
  } catch (e) {
    return errorResponse(e);
  }
}
