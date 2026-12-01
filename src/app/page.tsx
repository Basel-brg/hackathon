import Link from "next/link";

interface QuickRoute {
  href: string;
  title: string;
  subtitle: string;
}

const QUICK_ROUTES: readonly QuickRoute[] = [
  {
    href: "/shop",
    title: "Shop Catalog",
    subtitle: "Hanging rail garments, floating sneakers & studio grid",
  },
  {
    href: "/account",
    title: "Account & Orders",
    subtitle: "Sign in, upload payment receipt & track order status",
  },
  {
    href: "/admin",
    title: "Admin Studio",
    subtitle: "Manage products, lookbook pins & approve orders",
  },
];

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-[calc(100vh-3.5rem)] max-w-5xl flex-col justify-center px-4 py-12 sm:px-6 lg:px-8">
      <div className="rounded-3xl border border-line bg-surface p-8 sm:p-12">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-6">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.28em] text-muted">
              Interactive Lookbook Storefront
            </p>
            <h1 className="mt-2 text-4xl font-semibold tracking-[0.18em] text-ink sm:text-5xl">
              SLAYY
            </h1>
          </div>
          <span className="inline-flex items-center gap-2 rounded-full border border-line bg-canvas px-3.5 py-1.5 text-xs font-medium text-muted">
            <span className="h-2 w-2 rounded-full bg-ink" aria-hidden="true" />
            Foundation ready
          </span>
        </div>

        <p className="mt-6 max-w-xl text-sm leading-relaxed text-muted sm:text-base">
          Minimalist studio shell initialized. Explore the storefront routes below while the
          interactive Try the Look hero stage is mounted here.
        </p>

        <div className="mt-8 grid gap-4 sm:grid-cols-3">
          {QUICK_ROUTES.map((route) => (
            <Link
              key={route.href}
              href={route.href}
              className="group flex flex-col justify-between rounded-2xl border border-line bg-canvas p-5 transition-colors hover:border-ink hover:bg-surface"
            >
              <div>
                <h2 className="text-sm font-semibold tracking-wide text-ink">
                  {route.title}
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-muted">{route.subtitle}</p>
              </div>
              <span className="mt-4 text-xs font-medium text-ink transition-transform group-hover:translate-x-0.5">
                Open {route.href} →
              </span>
            </Link>
          ))}
        </div>
      </div>
    </main>
  );
}
