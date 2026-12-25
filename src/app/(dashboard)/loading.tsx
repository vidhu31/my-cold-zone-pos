export default function DashboardLoading() {
  return (
    <div className="space-y-4 animate-pulse" aria-busy="true" aria-label="Loading page">
      <div className="flex items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="h-7 w-48 rounded-lg bg-muted" />
          <div className="h-4 w-72 max-w-full rounded bg-muted/70" />
        </div>
        <div className="h-11 w-32 rounded-lg bg-muted" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="h-24 rounded-xl border bg-card" />
        <div className="h-24 rounded-xl border bg-card" />
        <div className="h-24 rounded-xl border bg-card" />
        <div className="h-24 rounded-xl border bg-card" />
      </div>

      <div className="h-72 rounded-xl border bg-card" />
    </div>
  );
}
