"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { useAuth } from "@/modules/auth/AuthProvider";

const NAV: { href: string; label: string }[] = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/products", label: "Products" },
  { href: "/admin/looks", label: "Looks" },
  { href: "/admin/orders", label: "Orders" },
];

function isActive(pathname: string, href: string): boolean {
  if (href === "/admin") return pathname === "/admin";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export default function AdminLayout({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const pathname = usePathname();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8F7F4] text-[#171717]">
        <p role="status">Loading admin…</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#F8F7F4] text-[#171717]">
        <p className="text-lg font-semibold">Please sign in to continue.</p>
        <Link
          href="/login"
          className="rounded-full bg-[#171717] px-6 py-2.5 text-sm font-medium text-white hover:opacity-90"
        >
          Go to login
        </Link>
      </div>
    );
  }

  if (user.role !== "ADMIN") {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-2 bg-[#F8F7F4] text-[#171717]">
        <h1 className="text-2xl font-semibold">Access denied</h1>
        <p className="text-sm text-neutral-600">This area is for SLAYY administrators only.</p>
        <Link href="/" className="mt-3 text-sm underline">
          Back to store
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8F7F4] text-[#171717] md:flex">
      <aside className="border-b border-neutral-200 bg-white md:min-h-screen md:w-56 md:shrink-0 md:border-b-0 md:border-r">
        <div className="flex items-center justify-between px-4 py-3 md:block md:px-6 md:py-6">
          <div>
            <p className="text-lg font-bold tracking-[0.2em]">SLAYY</p>
            <p className="text-xs uppercase tracking-widest text-neutral-500">Admin</p>
          </div>
          <p className="truncate text-xs text-neutral-500 md:mt-4">{user.email}</p>
        </div>
        <nav aria-label="Admin sections" className="flex gap-1 overflow-x-auto px-3 pb-3 md:flex-col md:px-3 md:pb-0">
          {NAV.map((item) => {
            const active = isActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`whitespace-nowrap rounded-lg px-4 py-2 text-sm font-medium transition ${
                  active ? "bg-[#171717] text-white" : "text-neutral-700 hover:bg-neutral-100"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      </aside>
      <main className="min-w-0 flex-1 px-4 py-6 md:px-10 md:py-10">{children}</main>
    </div>
  );
}
