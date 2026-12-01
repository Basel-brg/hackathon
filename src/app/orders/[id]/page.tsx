"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ApiError, fetchJson } from "@/lib/api-client";
import { useAuth } from "@/modules/auth/AuthProvider";
import { OrderTrackingLive } from "@/modules/orders/components/OrderTrackingLive";
import type { OrderDto } from "@/modules/orders/orders.types";

type State =
  | { kind: "loading" }
  | { kind: "notFound" }
  | { kind: "error"; message: string }
  | { kind: "ready"; order: OrderDto };

export default function OrderPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const router = useRouter();
  const { user, idToken, loading } = useAuth();
  const [state, setState] = useState<State>({ kind: "loading" });

  useEffect(() => {
    if (!loading && !user) {
      router.replace(`/login?next=${encodeURIComponent(`/orders/${id}`)}`);
    }
  }, [loading, user, router, id]);

  useEffect(() => {
    if (!idToken || !id) return;
    let cancelled = false;
    setState({ kind: "loading" });
    fetchJson<{ order: OrderDto }>(`/api/orders/${encodeURIComponent(id)}`, { token: idToken })
      .then((res) => {
        if (!cancelled) setState({ kind: "ready", order: res.order });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 404) {
          setState({ kind: "notFound" });
        } else {
          setState({
            kind: "error",
            message: err instanceof Error ? err.message : "Could not load the order.",
          });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [idToken, id]);

  if (state.kind === "ready") {
    return (
      <main className="min-h-screen bg-canvas text-ink">
        <OrderTrackingLive initialOrder={state.order} />
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-canvas text-ink">
      <div className="mx-auto max-w-3xl px-4 py-16 text-center sm:px-6">
        {state.kind === "notFound" ? (
          <>
            <h1 className="text-2xl font-semibold">Order not found</h1>
            <Link href="/account" className="mt-4 inline-block text-sm underline">
              Back to my account
            </Link>
          </>
        ) : state.kind === "error" ? (
          <p role="alert" className="text-sm text-red-700">
            {state.message}
          </p>
        ) : (
          <p className="text-sm text-muted" role="status">
            Loading order…
          </p>
        )}
      </div>
    </main>
  );
}
