import { Calendar, Clock, AlertTriangle, CheckCircle2 } from "lucide-react";
import { getDeadlineBadgeMeta, type DeadlineTone } from "@/lib/date";
import type { TaskStatus } from "@/lib/types";

const TONE_CLASS: Record<DeadlineTone, string> = {
  overdue: "bg-rose-50 text-rose-700 border-rose-200",
  today: "bg-amber-50 text-amber-800 border-amber-200",
  done: "bg-emerald-50/70 text-emerald-700 border-emerald-200/80",
  upcoming: "bg-slate-100/80 text-slate-600 border-slate-200",
};

export function DeadlineBadge({
  deadline,
  status,
  compact = false,
}: {
  deadline: string;
  status: TaskStatus;
  compact?: boolean;
}) {
  const meta = getDeadlineBadgeMeta(deadline, status);

  return (
    <div className="inline-flex flex-wrap items-center gap-1.5">
      <span
        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${TONE_CLASS[meta.tone]}`}
        title={`Deadline: ${meta.dateLabel} (WIB)`}
      >
        {meta.tone === "overdue" && <AlertTriangle className="h-3 w-3 shrink-0" />}
        {meta.tone === "today" && <Clock className="h-3 w-3 shrink-0" />}
        {meta.tone === "done" && <CheckCircle2 className="h-3 w-3 shrink-0" />}
        {meta.tone === "upcoming" && <Calendar className="h-3 w-3 shrink-0" />}
        <span>{meta.tone === "upcoming" ? meta.dateLabel : meta.label}</span>
      </span>
      {!compact && meta.tone !== "upcoming" && (
        <span className="text-xs text-slate-500 whitespace-nowrap">
          {meta.dateLabel}
        </span>
      )}
    </div>
  );
}
