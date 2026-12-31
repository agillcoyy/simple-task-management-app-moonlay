"use client";

import { ClipboardList, Pencil, Trash2, User as UserIcon } from "lucide-react";
import type { Task } from "@/lib/types";
import { DeadlineBadge } from "./DeadlineBadge";
import { StatusBadge } from "./StatusBadge";

interface TaskTableProps {
  tasks: Task[];
  onEdit: (task: Task) => void;
  onDelete: (task: Task) => void;
}

export function TaskTable({ tasks, onEdit, onDelete }: TaskTableProps) {
  if (tasks.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-50 text-teal-600">
          <ClipboardList className="h-6 w-6" />
        </div>
        <h3 className="mt-3 text-sm font-semibold text-slate-800">
          Belum ada task yang sesuai
        </h3>
        <p className="mt-1 max-w-sm text-xs text-slate-500">
          Coba ubah kata kunci pencarian atau reset filter untuk melihat seluruh
          daftar task tim.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200/80 text-left">
          <thead className="bg-slate-50/80">
            <tr>
              <th className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                Task
              </th>
              <th className="px-4 py-3.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                Status
              </th>
              <th className="px-4 py-3.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                Assignee
              </th>
              <th className="px-4 py-3.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                Deadline (WIB)
              </th>
              <th className="px-5 py-3.5 text-right text-xs font-semibold uppercase tracking-wider text-slate-500">
                Aksi
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {tasks.map((task) => (
              <tr
                key={task.id}
                onClick={() => onEdit(task)}
                className="group cursor-pointer transition hover:bg-teal-50/30"
              >
                <td className="max-w-md px-5 py-3.5">
                  <p className="font-semibold text-slate-800 group-hover:text-teal-800">
                    {task.title}
                  </p>
                  {task.description && (
                    <p className="mt-0.5 line-clamp-1 text-xs text-slate-500">
                      {task.description}
                    </p>
                  )}
                </td>
                <td className="px-4 py-3.5">
                  <StatusBadge status={task.status} />
                </td>
                <td className="px-4 py-3.5">
                  <div className="inline-flex items-center gap-2 text-sm text-slate-700 whitespace-nowrap">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-teal-100 text-xs font-semibold text-teal-800">
                      {task.assignee ? (
                        task.assignee.name.charAt(0).toUpperCase()
                      ) : (
                        <UserIcon className="h-3.5 w-3.5" />
                      )}
                    </span>
                    <span>
                      {task.assignee ? task.assignee.name : "Belum ditugaskan"}
                    </span>
                  </div>
                </td>
                <td className="px-4 py-3.5">
                  <DeadlineBadge deadline={task.deadline} status={task.status} />
                </td>
                <td
                  className="px-5 py-3.5 text-right"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="inline-flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onEdit(task)}
                      className="rounded-lg p-1.5 text-slate-500 transition hover:bg-teal-50 hover:text-teal-700"
                      title="Edit & lihat riwayat aktivitas"
                      aria-label={`Edit ${task.title}`}
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(task)}
                      className="rounded-lg p-1.5 text-slate-500 transition hover:bg-rose-50 hover:text-rose-600"
                      title="Hapus task"
                      aria-label={`Hapus ${task.title}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
