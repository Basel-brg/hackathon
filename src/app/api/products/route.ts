import { NextResponse } from "next/server";
import { listPublicProducts } from "@/modules/catalog/catalog.public";
import {
  isCategory,
  type Category,
  type ProductsApiResponse,
} from "@/modules/catalog/catalog.types";

export async function GET(request: Request): Promise<NextResponse> {
  try {
    const { searchParams } = new URL(request.url);
    const rawCategory = searchParams.get("category");

    let categoryFilter: Category | undefined;
    if (rawCategory !== null) {
      const normalized = rawCategory.trim().toUpperCase();
      if (normalized.length > 0 && normalized !== "ALL") {
        if (!isCategory(normalized)) {
          return NextResponse.json(
            {
              error:
                "Invalid category parameter. Expected one of: HOODIE, TEE, PANTS, SNEAKER.",
            },
            { status: 400 }
          );
        }
        categoryFilter = normalized;
      }
    }

    const products = await listPublicProducts(categoryFilter);
    const body: ProductsApiResponse = { products };
    return NextResponse.json(body, { status: 200 });
  } catch (error) {
    console.error("[GET /api/products] Failed to load catalog products:", error);
    return NextResponse.json(
      { error: "Unable to load products right now." },
      { status: 500 }
    );
  }
}
