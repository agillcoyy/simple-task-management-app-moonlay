export function SummarySkeleton() {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {Array.from({ length: 4 }).map((_, idx) => (
        <div
          key={idx}
          className="animate-pulse rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm"
        >
          <div className="h-3.5 w-20 rounded bg-slate-200" />
          <div className="mt-3 h-7 w-12 rounded bg-slate-200" />
          <div className="mt-2 h-3 w-24 rounded bg-slate-100" />
        </div>
      ))}
    </div>
  );
}

export function TaskListSkeleton({ mode }: { mode: "table" | "kanban" }) {
  if (mode === "kanban") {
    return (
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {Array.from({ length: 3 }).map((_, colIdx) => (
          <div
            key={colIdx}
            className="rounded-2xl border border-slate-200/80 bg-slate-100/70 p-3.5"
          >
            <div className="mb-3 flex items-center justify-between">
              <div className="h-5 w-24 animate-pulse rounded bg-slate-200" />
              <div className="h-5 w-8 animate-pulse rounded-full bg-slate-200" />
            </div>
            <div className="space-y-3">
              {Array.from({ length: 2 }).map((__, cardIdx) => (
                <div
                  key={cardIdx}
                  className="animate-pulse rounded-xl border border-slate-200 bg-white p-3.5"
                >
                  <div className="h-4 w-3/4 rounded bg-slate-200" />
                  <div className="mt-2 h-3 w-full rounded bg-slate-100" />
                  <div className="mt-4 flex items-center justify-between">
                    <div className="h-5 w-20 rounded-full bg-slate-200" />
                    <div className="h-5 w-20 rounded bg-slate-100" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
      <div className="divide-y divide-slate-100">
        {Array.from({ length: 5 }).map((_, idx) => (
          <div key={idx} className="flex animate-pulse items-center gap-4 px-5 py-4">
            <div className="flex-1 space-y-2">
              <div className="h-4 w-2/5 rounded bg-slate-200" />
              <div className="h-3 w-3/5 rounded bg-slate-100" />
            </div>
            <div className="h-6 w-20 rounded-full bg-slate-200" />
            <div className="hidden h-6 w-24 rounded-full bg-slate-100 sm:block" />
            <div className="hidden h-4 w-24 rounded bg-slate-100 md:block" />
          </div>
        ))}
      </div>
    </div>
  );
}
