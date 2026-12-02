import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-[calc(100vh-3.5rem)] max-w-xl flex-col items-center justify-center px-4 py-16 text-center">
      <p className="text-xs font-medium uppercase tracking-[0.24em] text-muted">404</p>
      <h1 className="mt-3 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
        Page not found
      </h1>
      <p className="mt-3 text-sm leading-relaxed text-muted">
        The studio piece or lookbook page you are looking for is not available.
      </p>
      <div className="mt-7 flex flex-col items-center gap-3 sm:flex-row">
        <Link
          href="/"
          className="rounded-full bg-ink px-6 py-2.5 text-sm font-medium text-surface transition-opacity hover:opacity-90"
        >
          Return to SLAYY
        </Link>
        <Link
          href="/shop"
          className="rounded-full border border-ink px-6 py-2.5 text-sm font-medium text-ink transition-colors hover:bg-ink hover:text-surface"
        >
          Browse the shop
        </Link>
      </div>
    </main>
  );
}
