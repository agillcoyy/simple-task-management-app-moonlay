import type { TaskStatus } from "@/lib/types";

const STATUS_STYLE: Record<TaskStatus, string> = {
  Todo: "bg-slate-100 text-slate-700 border-slate-200",
  "In Progress": "bg-teal-50 text-teal-700 border-teal-200",
  Done: "bg-emerald-50 text-emerald-700 border-emerald-200",
};

const DOT_STYLE: Record<TaskStatus, string> = {
  Todo: "bg-slate-400",
  "In Progress": "bg-teal-500",
  Done: "bg-emerald-500",
};

export function StatusBadge({ status }: { status: TaskStatus }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${STATUS_STYLE[status]}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${DOT_STYLE[status]}`} />
      {status}
    </span>
  );
}
