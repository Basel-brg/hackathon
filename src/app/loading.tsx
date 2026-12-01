export default function Loading() {
  return (
    <main
      aria-busy="true"
      aria-label="Loading studio view"
      className="mx-auto flex min-h-[calc(100vh-3.5rem)] max-w-7xl flex-col justify-center gap-8 bg-canvas px-4 py-10 sm:px-6 lg:px-8"
    >
      <div className="space-y-3">
        <div className="h-3 w-28 animate-pulse rounded-full bg-line" />
        <div className="h-9 w-56 animate-pulse rounded-lg bg-line/80" />
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className="aspect-[3/4] max-h-[540px] w-full animate-pulse rounded-2xl border border-line bg-surface" />
        <div className="flex flex-col justify-between gap-4 rounded-2xl border border-line bg-surface p-6">
          <div className="space-y-4">
            <div className="h-4 w-32 animate-pulse rounded bg-line" />
            <div className="h-16 w-full animate-pulse rounded-xl bg-canvas" />
            <div className="h-16 w-full animate-pulse rounded-xl bg-canvas" />
            <div className="h-16 w-full animate-pulse rounded-xl bg-canvas" />
          </div>
          <div className="h-11 w-full animate-pulse rounded-full bg-line" />
        </div>
      </div>
    </main>
  );
}
