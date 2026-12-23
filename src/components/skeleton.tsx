/** Placeholder shown while a part of the page that depends on the session streams in. */
export function Skeleton({ lines = 3 }: { lines?: number }) {
  return (
    <div className="space-y-3" role="status" aria-label="Loading">
      {Array.from({ length: lines }, (_, index) => (
        <div key={index} className="h-20 animate-pulse rounded-3xl bg-line/50" />
      ))}
    </div>
  );
}
