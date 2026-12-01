import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { listPublicLooks } from "@/modules/catalog/catalog.public";
import type { Category, LookDto } from "@/modules/catalog/catalog.types";
import { TryTheLookHero } from "@/modules/catalog/components/TryTheLookHero";

export const dynamic = "force-dynamic";

interface StageShortcut {
  category: Category;
  label: string;
  stageNote: string;
}

const STAGE_SHORTCUTS: readonly StageShortcut[] = [
  {
    category: "HOODIE",
    label: "Hoodies",
    stageNote: "Hanging Rail Stage",
  },
  {
    category: "TEE",
    label: "T-Shirts",
    stageNote: "Hanging Rail Stage",
  },
  {
    category: "PANTS",
    label: "Pants",
    stageNote: "Hanging Rail Stage",
  },
  {
    category: "SNEAKER",
    label: "Sneakers",
    stageNote: "Floating Sneaker Stage",
  },
] as const;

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
    <main className="min-h-screen overflow-x-clip bg-[#F8F7F4] text-[#171717]">
      <TryTheLookHero initialLooks={looks} initialError={initialError} />

      {/* Direct Shortcuts to Interactive Stages & Grid */}
      <section className="mx-auto max-w-[1440px] border-t border-[#171717]/10 px-4 py-12 sm:px-6 lg:px-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[#171717]/50">
              SLAYY · Interactive Stages
            </p>
            <h2 className="mt-1 text-xl font-semibold tracking-tight sm:text-2xl">
              Explore by silhouette
            </h2>
          </div>
          <Link
            href="/shop?view=grid"
            className="text-xs font-semibold uppercase tracking-[0.16em] text-[#171717]/70 underline-offset-4 hover:text-[#171717] hover:underline"
          >
            View All in Studio Grid
          </Link>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {STAGE_SHORTCUTS.map((item) => (
            <Link
              key={item.category}
              href={`/shop?category=${item.category}&view=stage`}
              className="group flex flex-col justify-between rounded-2xl border border-[#171717]/10 bg-white/75 p-5 transition hover:border-[#171717] hover:bg-white"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#171717]/50">
                  {item.stageNote}
                </span>
                <ArrowUpRight
                  className="h-4 w-4 text-[#171717]/50 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#171717]"
                  aria-hidden="true"
                />
              </div>
              <p className="mt-6 text-lg font-semibold tracking-tight text-[#171717]">
                {item.label}
              </p>
            </Link>
          ))}
        </div>
      </section>
    </main>
  );
}
