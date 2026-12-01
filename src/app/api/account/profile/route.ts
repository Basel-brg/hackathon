import { NextResponse } from "next/server";
import { AuthError, requireAuth } from "@/modules/auth/auth.server";
import { AccountConflictError, AccountNotFoundError, getProfile, updateProfile } from "@/modules/account/account.server";
import { profilePatchSchema } from "@/modules/account/account.schemas";

function errorResponse(err: unknown): NextResponse {
  if (err instanceof AuthError || err instanceof AccountNotFoundError || err instanceof AccountConflictError) {
    return NextResponse.json({ error: err.message }, { status: err.status });
  }
  console.error(err);
  return NextResponse.json({ error: "Internal server error" }, { status: 500 });
}

export async function GET(req: Request) {
  try {
    const user = await requireAuth(req);
    const profile = await getProfile(user.id);
    return NextResponse.json({ profile });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function PATCH(req: Request) {
  try {
    const user = await requireAuth(req);
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 422 });
    }
    const parsed = profilePatchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request", details: parsed.error.issues }, { status: 422 });
    }
    const profile = await updateProfile(user.id, parsed.data);
    return NextResponse.json({ profile });
  } catch (err) {
    return errorResponse(err);
  }
}
