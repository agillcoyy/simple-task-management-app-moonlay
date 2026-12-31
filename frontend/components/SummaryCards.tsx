import { AlertTriangle, CheckCircle2, CircleDashed, Loader2 } from "lucide-react";
import type { TaskSummary } from "@/lib/types";

interface SummaryCardsProps {
  summary: TaskSummary;
}

export function SummaryCards({ summary }: SummaryCardsProps) {
  const cards = [
    {
      label: "Todo",
      value: summary.todo,
      hint: "Siap dikerjakan",
      icon: CircleDashed,
      accent: "text-slate-600 bg-slate-100",
      border: "border-slate-200/90",
    },
    {
      label: "In Progress",
      value: summary.in_progress,
      hint: `${summary.due_today} jatuh tempo hari ini`,
      icon: Loader2,
      accent: "text-teal-700 bg-teal-50",
      border: "border-teal-200/80",
    },
    {
      label: "Done",
      value: summary.done,
      hint: `Dari total ${summary.total} task`,
      icon: CheckCircle2,
      accent: "text-emerald-700 bg-emerald-50",
      border: "border-emerald-200/80",
    },
    {
      label: "Overdue",
      value: summary.overdue,
      hint: summary.overdue > 0 ? "Butuh tindak lanjut" : "Semua aman terkendali",
      icon: AlertTriangle,
      accent:
        summary.overdue > 0
          ? "text-rose-700 bg-rose-50"
          : "text-slate-500 bg-slate-100",
      border: summary.overdue > 0 ? "border-rose-200/90" : "border-slate-200/90",
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div
            key={card.label}
            className={`rounded-2xl border bg-white p-4 shadow-sm transition hover:shadow-md ${card.border}`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                {card.label}
              </span>
              <span className={`rounded-lg p-1.5 ${card.accent}`}>
                <Icon className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
              {card.value}
            </p>
            <p className="mt-1 text-xs text-slate-500">{card.hint}</p>
          </div>
        );
      })}
    </div>
  );
}
