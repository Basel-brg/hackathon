import { listPublicLooks } from "@/modules/catalog/catalog.public";
import type { LookDto } from "@/modules/catalog/catalog.types";
import { TryTheLookHero } from "@/modules/catalog/components/TryTheLookHero";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  let looks: LookDto[] = [];
  let initialError: string | null = null;

  try {
    looks = await listPublicLooks();
  } catch (error) {
    console.error("[HomePage] Failed to load public looks:", error);
    initialError = "We could not load the lookbook right now. Please try again.";
  }

  return (
    <main className="min-h-[calc(100dvh-3.5rem)] overflow-x-clip bg-[#F8F7F4] text-[#171717]">
      <TryTheLookHero initialLooks={looks} initialError={initialError} />
    </main>
  );
}
