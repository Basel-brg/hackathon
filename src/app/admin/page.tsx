"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { fetchJson } from "@/lib/api-client";
import { useAuth } from "@/modules/auth/AuthProvider";
import type { AdminProductDto } from "@/modules/catalog/catalog.schemas";
import type { AdminOrderDto } from "@/modules/orders/orders.admin";

type Stats = {
  waitingReview: number;
  pending: number;
  activeProducts: number;
  lowStock: number;
};

const LOW_STOCK_THRESHOLD = 2;

export default function AdminOverviewPage() {
  const { idToken } = useAuth();
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!idToken) return;
    let cancelled = false;
    async function load() {
      try {
        const [waiting, pending, products] = await Promise.all([
          fetchJson<{ orders: AdminOrderDto[] }>("/api/admin/orders?filter=WAITING_REVIEW", { token: idToken }),
          fetchJson<{ orders: AdminOrderDto[] }>("/api/admin/orders?filter=PENDING", { token: idToken }),
          fetchJson<{ products: AdminProductDto[] }>("/api/admin/products", { token: idToken }),
        ]);
        if (cancelled) return;
        const active = products.products.filter((p) => p.isActive);
        setStats({
          waitingReview: waiting.orders.length,
          pending: pending.orders.length,
          activeProducts: active.length,
          lowStock: active.filter((p) => p.totalStock <= LOW_STOCK_THRESHOLD).length,
        });
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "Failed to load stats");
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [idToken]);

  const cards: { label: string; value: number | null; href: string; hint: string }[] = [
    { label: "Waiting Dekont review", value: stats ? stats.waitingReview : null, href: "/admin/orders", hint: "Review transfer receipts" },
    { label: "Pending orders", value: stats ? stats.pending : null, href: "/admin/orders", hint: "Awaiting confirmation" },
    { label: "Active products", value: stats ? stats.activeProducts : null, href: "/admin/products", hint: "Visible in the store" },
    { label: `Low stock (≤ ${LOW_STOCK_THRESHOLD})`, value: stats ? stats.lowStock : null, href: "/admin/products", hint: "Active products nearly sold out" },
  ];

  return (
    <div>
      <h1 className="text-2xl font-semibold">Overview</h1>
      <p className="mt-1 text-sm text-neutral-600">What needs your attention today.</p>

      {error && (
        <p role="alert" className="mt-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}

      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((c) => (
          <Link
            key={c.label}
            href={c.href}
            className="rounded-2xl border border-neutral-200 bg-white p-5 transition hover:border-[#171717]"
          >
            <p className="text-sm text-neutral-600">{c.label}</p>
            <p className="mt-2 text-4xl font-semibold tabular-nums">
              {c.value === null ? (error ? "–" : "…") : c.value}
            </p>
            <p className="mt-2 text-xs text-neutral-500">{c.hint} →</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
