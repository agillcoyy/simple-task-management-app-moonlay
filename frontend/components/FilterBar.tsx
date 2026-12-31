"use client";

import { Columns3, List, RotateCcw, Search } from "lucide-react";
import type { TaskFilters, TaskStatus, User } from "@/lib/types";

interface FilterBarProps {
  filters: TaskFilters;
  users: User[];
  viewMode: "table" | "kanban";
  onChangeFilters: (next: TaskFilters) => void;
  onChangeViewMode: (mode: "table" | "kanban") => void;
}

const STATUS_OPTIONS: TaskStatus[] = ["Todo", "In Progress", "Done"];

export function FilterBar({
  filters,
  users,
  viewMode,
  onChangeFilters,
  onChangeViewMode,
}: FilterBarProps) {
  const hasActiveFilter = Boolean(
    filters.search || filters.status || filters.assignee_id || filters.overdue
  );

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-sm lg:flex-row lg:items-center lg:justify-between">
      <div className="flex flex-1 flex-wrap items-center gap-2.5">
        {/* Search input */}
        <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={filters.search ?? ""}
            onChange={(e) =>
              onChangeFilters({ ...filters, search: e.target.value })
            }
            placeholder="Cari judul atau deskripsi..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pl-9 pr-3 text-sm text-slate-800 outline-none transition focus:border-teal-500 focus:bg-white focus:ring-2 focus:ring-teal-500/15"
          />
        </div>

        {/* Status filter */}
        <select
          value={filters.status ?? ""}
          onChange={(e) =>
            onChangeFilters({
              ...filters,
              status: e.target.value as TaskStatus | "",
            })
          }
          aria-label="Filter status"
          className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-slate-700 outline-none transition focus:border-teal-500 focus:bg-white focus:ring-2 focus:ring-teal-500/15"
        >
          <option value="">Semua Status</option>
          {STATUS_OPTIONS.map((status) => (
            <option key={status} value={status}>
              {status}
            </option>
          ))}
        </select>

        {/* Assignee filter */}
        <select
          value={filters.assignee_id ?? ""}
          onChange={(e) =>
            onChangeFilters({
              ...filters,
              assignee_id: e.target.value ? Number(e.target.value) : "",
            })
          }
          aria-label="Filter assignee"
          className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-slate-700 outline-none transition focus:border-teal-500 focus:bg-white focus:ring-2 focus:ring-teal-500/15"
        >
          <option value="">Semua Assignee</option>
          {users.map((user) => (
            <option key={user.id} value={user.id}>
              {user.name}
            </option>
          ))}
        </select>

        {/* Overdue toggle */}
        <button
          type="button"
          onClick={() =>
            onChangeFilters({ ...filters, overdue: !filters.overdue })
          }
          className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-sm font-medium transition ${
            filters.overdue
              ? "border-rose-300 bg-rose-50 text-rose-700 shadow-sm"
              : "border-slate-200 bg-slate-50/70 text-slate-600 hover:bg-slate-100"
          }`}
        >
          <span
            className={`h-2 w-2 rounded-full ${
              filters.overdue ? "bg-rose-500" : "bg-slate-300"
            }`}
          />
          Overdue saja
        </button>

        {hasActiveFilter && (
          <button
            type="button"
            onClick={() =>
              onChangeFilters({
                search: "",
                status: "",
                assignee_id: "",
                overdue: false,
              })
            }
            className="inline-flex items-center gap-1 rounded-xl px-2.5 py-2 text-xs font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-700"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        )}
      </div>

      {/* View Mode Toggle */}
      <div className="inline-flex self-start rounded-xl border border-slate-200 bg-slate-100/80 p-1 lg:self-auto">
        <button
          type="button"
          onClick={() => onChangeViewMode("table")}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
            viewMode === "table"
              ? "bg-white text-teal-700 shadow-sm"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          <List className="h-3.5 w-3.5" />
          List / Table
        </button>
        <button
          type="button"
          onClick={() => onChangeViewMode("kanban")}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
            viewMode === "kanban"
              ? "bg-white text-teal-700 shadow-sm"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          <Columns3 className="h-3.5 w-3.5" />
          Kanban Board
        </button>
      </div>
    </div>
  );
}
