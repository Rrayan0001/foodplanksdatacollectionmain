export default function AdminLoading() {
  return (
    <div className="space-y-5" aria-busy="true" aria-live="polite">
      <div className="h-6 w-40 animate-pulse rounded bg-[var(--color-wood)]/15" />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="h-20 animate-pulse rounded-xl bg-[var(--color-wood)]/10" />
        ))}
      </div>
      <div className="h-64 animate-pulse rounded-xl bg-[var(--color-wood)]/10" />
    </div>
  );
}
