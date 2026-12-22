export function PageLoadingState({ label = 'Loading...' }: { label?: string }) {
  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3 p-8">
      <div
        className="h-8 w-8 rounded-full border-2 border-slate-200 border-t-indigo-700 animate-spin"
        aria-hidden="true"
      />
      <p className="text-sm font-medium text-slate-600">{label}</p>
    </div>
  );
}

export function TableSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-3">
      {Array.from({ length: rows }).map((_, index) => (
        <div
          key={index}
          className="h-14 w-full rounded-lg bg-slate-100 animate-pulse border border-slate-200/70"
        />
      ))}
    </div>
  );
}
