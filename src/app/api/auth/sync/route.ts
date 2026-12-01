import { NextResponse } from "next/server";
import { AuthError, requireAuth } from "@/modules/auth/auth.server";

export async function POST(req: Request) {
  try {
    const user = await requireAuth(req);
    return NextResponse.json({ user });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json(
        { error: { message: err.message } },
        { status: err.status },
      );
    }
    console.error("Auth sync failed:", err);
    return NextResponse.json(
      { error: { message: "Authentication sync failed" } },
      { status: 500 },
    );
  }
}
