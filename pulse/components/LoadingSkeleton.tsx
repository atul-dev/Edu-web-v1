export function SkeletonCard() {
  return (
    <div aria-hidden className="rounded-2xl border border-line bg-surface p-5" data-testid="skeleton-card">
      <div className="skeleton mb-3 h-3 w-40" />
      <div className="skeleton mb-2 h-4 w-11/12" />
      <div className="skeleton mb-4 h-4 w-3/4" />
      <div className="skeleton h-3 w-1/2" />
    </div>
  );
}

export function LoadingSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="space-y-3">
      {Array.from({ length: count }, (_, i) => (
        <SkeletonCard key={i} />
      ))}
    </div>
  );
}

export function SummarySkeleton() {
  return (
    <div aria-hidden className="rounded-2xl border border-line bg-surface p-6">
      <div className="skeleton mb-4 h-5 w-36" />
      <div className="skeleton mb-2 h-3.5 w-full" />
      <div className="skeleton mb-2 h-3.5 w-10/12" />
      <div className="skeleton h-3.5 w-8/12" />
    </div>
  );
}
