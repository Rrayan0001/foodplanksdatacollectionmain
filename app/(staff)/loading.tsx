export default function StaffLoading() {
  return (
    <div className="space-y-4" aria-busy="true" aria-live="polite">
      <div className="h-5 w-32 animate-pulse rounded bg-[var(--color-wood)]/15" />
      <div className="h-14 w-full animate-pulse rounded-lg bg-[var(--color-wood)]/10" />
      <div className="grid grid-cols-2 gap-3">
        <div className="h-14 animate-pulse rounded-lg bg-[var(--color-wood)]/10" />
        <div className="h-14 animate-pulse rounded-lg bg-[var(--color-wood)]/10" />
      </div>
      <div className="h-14 animate-pulse rounded-lg bg-[var(--color-wood)]/10" />
      <div className="h-12 w-full animate-pulse rounded-lg bg-[var(--color-wood)]/10" />
    </div>
  );
}
