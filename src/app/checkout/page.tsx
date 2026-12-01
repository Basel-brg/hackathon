"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/modules/auth/AuthProvider";
import { CheckoutForm } from "@/modules/orders/components/CheckoutForm";

export default function CheckoutPage() {
  const router = useRouter();
  const { user, loading } = useAuth();

  useEffect(() => {
    if (!loading && !user) {
      router.replace("/login?next=/checkout");
    }
  }, [loading, user, router]);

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
      <CheckoutForm />
    </main>
  );
}
