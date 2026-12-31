"use client";

import { useState, type DragEvent } from "react";
import { ArrowLeft, ArrowRight, GripVertical, Pencil, Trash2 } from "lucide-react";
import type { Task, TaskStatus } from "@/lib/types";
import { DeadlineBadge } from "./DeadlineBadge";

interface KanbanBoardProps {
  tasks: Task[];
  updatingTaskId: number | null;
  onStatusChange: (task: Task, newStatus: TaskStatus) => Promise<void>;
  onEdit: (task: Task) => void;
  onDelete: (task: Task) => void;
}

const COLUMNS: {
  status: TaskStatus;
  title: string;
  headerBg: string;
  dotColor: string;
}[] = [
  {
    status: "Todo",
    title: "Todo",
    headerBg: "bg-slate-100/90 text-slate-700",
    dotColor: "bg-slate-400",
  },
  {
    status: "In Progress",
    title: "In Progress",
    headerBg: "bg-teal-50 text-teal-800",
    dotColor: "bg-teal-500",
  },
  {
    status: "Done",
    title: "Done",
    headerBg: "bg-emerald-50 text-emerald-800",
    dotColor: "bg-emerald-500",
  },
];

export function KanbanBoard({
  tasks,
  updatingTaskId,
  onStatusChange,
  onEdit,
  onDelete,
}: KanbanBoardProps) {
  const [draggedTaskId, setDraggedTaskId] = useState<number | null>(null);
  const [dragOverStatus, setDragOverStatus] = useState<TaskStatus | null>(null);

  const handleDragStart = (e: DragEvent<HTMLDivElement>, task: Task) => {
    setDraggedTaskId(task.id);
    e.dataTransfer.setData("text/plain", String(task.id));
    e.dataTransfer.effectAllowed = "move";
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>, status: TaskStatus) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    if (dragOverStatus !== status) {
      setDragOverStatus(status);
    }
  };

  const handleDrop = async (e: DragEvent<HTMLDivElement>, targetStatus: TaskStatus) => {
    e.preventDefault();
    setDragOverStatus(null);
    const idRaw = e.dataTransfer.getData("text/plain");
    const taskId = Number(idRaw || draggedTaskId);
    setDraggedTaskId(null);

    if (!taskId) return;
    const task = tasks.find((item) => item.id === taskId);
    if (!task || task.status === targetStatus || updatingTaskId === task.id) {
      return;
    }
    await onStatusChange(task, targetStatus);
  };

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
      {COLUMNS.map((col, colIndex) => {
        const colTasks = tasks.filter((t) => t.status === col.status);
        const isDropActive = dragOverStatus === col.status;

        return (
          <div
            key={col.status}
            onDragOver={(e) => handleDragOver(e, col.status)}
            onDragLeave={() => setDragOverStatus(null)}
            onDrop={(e) => void handleDrop(e, col.status)}
            className={`flex min-h-[380px] flex-col rounded-2xl border p-3 transition ${
              isDropActive
                ? "border-teal-400 bg-teal-50/40 ring-2 ring-teal-500/20"
                : "border-slate-200/80 bg-slate-100/60"
            }`}
          >
            {/* Column Header */}
            <div
              className={`mb-3 flex items-center justify-between rounded-xl px-3 py-2 ${col.headerBg}`}
            >
              <div className="flex items-center gap-2">
                <span className={`h-2 w-2 rounded-full ${col.dotColor}`} />
                <h3 className="text-xs font-bold uppercase tracking-wider">
                  {col.title}
                </h3>
              </div>
              <span className="rounded-full bg-white/90 px-2 py-0.5 text-xs font-semibold text-slate-700 shadow-sm">
                {colTasks.length}
              </span>
            </div>

            {/* Cards */}
            <div className="flex flex-1 flex-col gap-2.5">
              {colTasks.length === 0 ? (
                <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-slate-300/80 px-3 py-8 text-center text-xs text-slate-400">
                  Seret task ke kolom {col.title}
                </div>
              ) : (
                colTasks.map((task) => {
                  const isUpdating = updatingTaskId === task.id;
                  const prevCol = colIndex > 0 ? COLUMNS[colIndex - 1].status : null;
                  const nextCol =
                    colIndex < COLUMNS.length - 1
                      ? COLUMNS[colIndex + 1].status
                      : null;

                  return (
                    <div
                      key={task.id}
                      draggable={!isUpdating}
                      onDragStart={(e) => handleDragStart(e, task)}
                      onDragEnd={() => {
                        setDraggedTaskId(null);
                        setDragOverStatus(null);
                      }}
                      className={`group rounded-xl border border-slate-200/90 bg-white p-3.5 shadow-sm transition hover:border-teal-300 hover:shadow-md ${
                        draggedTaskId === task.id ? "opacity-50" : ""
                      } ${isUpdating ? "pointer-events-none opacity-60" : ""}`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => onEdit(task)}
                          className="flex-1 text-left text-sm font-semibold leading-snug text-slate-800 hover:text-teal-700"
                        >
                          {task.title}
                        </button>
                        <GripVertical className="mt-0.5 h-4 w-4 shrink-0 cursor-grab text-slate-300 group-hover:text-slate-400" />
                      </div>

                      {task.description && (
                        <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-500">
                          {task.description}
                        </p>
                      )}

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                        <DeadlineBadge
                          deadline={task.deadline}
                          status={task.status}
                          compact
                        />
                        <span className="inline-flex items-center gap-1.5 text-xs text-slate-600">
                          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-teal-100 text-[10px] font-bold text-teal-800">
                            {task.assignee
                              ? task.assignee.name.charAt(0).toUpperCase()
                              : "?"}
                          </span>
                          <span className="max-w-[110px] truncate">
                            {task.assignee ? task.assignee.name : "Unassigned"}
                          </span>
                        </span>
                      </div>

                      {/* Quick move & action footer */}
                      <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5">
                        <div className="flex items-center gap-1">
                          {prevCol && (
                            <button
                              type="button"
                              disabled={isUpdating}
                              onClick={() => void onStatusChange(task, prevCol)}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-600 transition hover:border-teal-300 hover:bg-teal-50 hover:text-teal-700"
                              title={`Pindah ke ${prevCol}`}
                            >
                              <ArrowLeft className="h-3 w-3" />
                              {prevCol}
                            </button>
                          )}
                          {nextCol && (
                            <button
                              type="button"
                              disabled={isUpdating}
                              onClick={() => void onStatusChange(task, nextCol)}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-600 transition hover:border-teal-300 hover:bg-teal-50 hover:text-teal-700"
                              title={`Pindah ke ${nextCol}`}
                            >
                              {nextCol}
                              <ArrowRight className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                        <div className="flex items-center gap-0.5">
                          <button
                            type="button"
                            onClick={() => onEdit(task)}
                            className="rounded-md p-1 text-slate-400 transition hover:bg-teal-50 hover:text-teal-700"
                            title="Detail & Edit"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDelete(task)}
                            className="rounded-md p-1 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                            title="Hapus"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
