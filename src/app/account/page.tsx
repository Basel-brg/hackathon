"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { fetchJson } from "@/lib/api-client";
import { formatPrice } from "@/lib/format";
import { useAuth } from "@/modules/auth/AuthProvider";
import {
  StatusBadge,
  orderStatusLabel,
  orderStatusTone,
  paymentStatusLabel,
  paymentStatusTone,
} from "@/modules/orders/components/OrderTrackingLive";
import { AddressBook } from "@/modules/account/components/AddressBook";
import { ChangePasswordSection } from "@/modules/account/components/ChangePasswordSection";
import { ProfileSection } from "@/modules/account/components/ProfileSection";
import type { OrderDto } from "@/modules/orders/orders.types";

export default function AccountPage() {
  const router = useRouter();
  const { user, idToken, loading, logout } = useAuth();
  const [orders, setOrders] = useState<OrderDto[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    if (!loading && !user) {
      router.replace("/login?next=/account");
    }
  }, [loading, user, router]);

  useEffect(() => {
    if (!idToken) return;
    let cancelled = false;
    setOrders(null);
    setError(null);
    fetchJson<{ orders: OrderDto[] }>("/api/orders", { token: idToken })
      .then((res) => {
        if (!cancelled) setOrders(res.orders);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Could not load your orders.");
      });
    return () => {
      cancelled = true;
    };
  }, [idToken]);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await logout();
      router.replace("/");
    } finally {
      setSigningOut(false);
    }
  }

  if (loading || !user) {
    return (
      <main className="min-h-screen bg-canvas text-ink">
        <p className="px-4 py-16 text-center text-sm text-muted" role="status">
          Loading…
        </p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-canvas text-ink">
      <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">My account</h1>

        <ProfileSection />
        <AddressBook />
        <ChangePasswordSection />

        <section aria-label="My orders" className="mt-8">
          <h2 className="text-lg font-semibold">My orders</h2>
          {error ? (
            <p role="alert" className="mt-4 rounded-md border border-red-300 bg-red-50 p-3 text-sm text-red-800">
              {error}
            </p>
          ) : orders === null ? (
            <p className="mt-4 text-sm text-muted" role="status">
              Loading your orders…
            </p>
          ) : orders.length === 0 ? (
            <div className="mt-4 rounded-lg border border-line bg-white p-8 text-center">
              <p className="text-muted">You have not placed any orders yet.</p>
              <Link href="/shop" className="mt-3 inline-block text-sm font-medium underline">
                Start shopping
              </Link>
            </div>
          ) : (
            <ul className="mt-4 space-y-3">
              {orders.map((order) => (
                <li
                  key={order.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-white p-4"
                >
                  <div className="min-w-0">
                    <p className="font-medium">{order.orderNumber}</p>
                    <p className="text-sm text-muted">
                      {new Date(order.createdAt).toLocaleDateString()} · {formatPrice(order.totalCents)}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <StatusBadge
                        label={paymentStatusLabel(order.paymentStatus)}
                        tone={paymentStatusTone(order.paymentStatus)}
                      />
                      <StatusBadge
                        label={orderStatusLabel(order.orderStatus)}
                        tone={orderStatusTone(order.orderStatus)}
                      />
                    </div>
                  </div>
                  <Link
                    href={`/orders/${order.id}`}
                    className="rounded-md bg-ink px-4 py-2 text-sm font-medium text-white"
                  >
                    Track
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-label="Sign out" className="mt-10 border-t border-line pt-6">
          <button
            type="button"
            onClick={() => void handleSignOut()}
            disabled={signingOut}
            className="rounded-md border border-line px-4 py-2 text-sm font-medium hover:border-ink disabled:opacity-50"
          >
            {signingOut ? "Signing out…" : "Sign out"}
          </button>
        </section>
      </div>
    </main>
  );
}
