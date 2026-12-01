"use client";

import Link from "next/link";
import { useEffect } from "react";

interface ErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function ErrorPage({ error, reset }: Readonly<ErrorProps>) {
  useEffect(() => {
    console.error("SLAYY route error:", error);
  }, [error]);

  return (
    <main className="mx-auto flex min-h-[calc(100vh-3.5rem)] max-w-xl flex-col items-center justify-center px-4 py-16 text-center">
      <p className="text-xs font-medium uppercase tracking-[0.24em] text-muted">
        Studio Interruption
      </p>
      <h1 className="mt-3 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
        Something went wrong
      </h1>
      <p className="mt-3 text-sm leading-relaxed text-muted">
        We could not load this studio view right now. Please try again or return to the lookbook.
      </p>
      {error.digest ? (
        <p className="mt-2 font-mono text-xs text-muted">Ref: {error.digest}</p>
      ) : null}
      <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => reset()}
          className="cursor-pointer rounded-full bg-ink px-6 py-2.5 text-sm font-medium text-surface transition-opacity hover:opacity-90"
        >
          Try again
        </button>
        <Link
          href="/"
          className="rounded-full border border-line bg-surface px-6 py-2.5 text-sm font-medium text-ink transition-colors hover:border-ink"
        >
          Back to Try the Look
        </Link>
      </div>
    </main>
  );
}
