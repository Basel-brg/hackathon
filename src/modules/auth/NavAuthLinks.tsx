"use client";

import Link from "next/link";
import { useAuth } from "./AuthProvider";

const LINK_CLASS =
  "whitespace-nowrap text-xs font-medium tracking-wide text-muted transition-colors hover:text-ink sm:text-sm";

/** Auth-aware nav links: Admin only for admins, Account when signed in, Login otherwise. */
export function NavAuthLinks() {
  const { user, loading } = useAuth();

  if (loading) {
    return <span aria-hidden="true" className="inline-block h-4 w-12" />;
  }

  if (!user) {
    return (
      <Link href="/login" className={LINK_CLASS}>
        Login
      </Link>
    );
  }

  return (
    <>
      {user.role === "ADMIN" ? (
        <Link href="/admin" className={LINK_CLASS}>
          Admin
        </Link>
      ) : null}
      <Link href="/account" className={LINK_CLASS}>
        Account
      </Link>
    </>
  );
}
