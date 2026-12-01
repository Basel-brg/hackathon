import { NextResponse } from "next/server";
import { listPublicLooks } from "@/modules/catalog/catalog.public";
import type { LooksApiResponse } from "@/modules/catalog/catalog.types";

export async function GET(): Promise<NextResponse> {
  try {
    const looks = await listPublicLooks();
    const body: LooksApiResponse = { looks };
    return NextResponse.json(body, { status: 200 });
  } catch (error) {
    console.error("[GET /api/looks] Failed to load active looks:", error);
    return NextResponse.json(
      { error: "Unable to load looks right now." },
      { status: 500 }
    );
  }
}
