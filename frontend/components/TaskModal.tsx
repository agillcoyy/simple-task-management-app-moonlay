"use client";

import { useEffect, useState, type FormEvent } from "react";
import { History, Loader2, X } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { formatTimestampWib, getTodayWibString } from "@/lib/date";
import type {
  Task,
  TaskActivity,
  TaskPayload,
  TaskStatus,
  User,
} from "@/lib/types";

interface TaskModalProps {
  isOpen: boolean;
  task: Task | null; // null = Create mode, non-null = Edit/Detail mode
  users: User[];
  onClose: () => void;
  onSaved: (saved: Task, isNew: boolean) => Promise<void> | void;
  onError: (msg: string) => void;
}

const STATUS_OPTIONS: TaskStatus[] = ["Todo", "In Progress", "Done"];

const ACTION_BADGE: Record<string, { label: string; style: string }> = {
  created: { label: "Dibuat", style: "bg-teal-50 text-teal-700 border-teal-200" },
  status_changed: {
    label: "Status",
    style: "bg-amber-50 text-amber-800 border-amber-200",
  },
  assignee_changed: {
    label: "Assignee",
    style: "bg-sky-50 text-sky-700 border-sky-200",
  },
  updated: {
    label: "Diperbarui",
    style: "bg-slate-100 text-slate-700 border-slate-200",
  },
};

export function TaskModal({
  isOpen,
  task,
  users,
  onClose,
  onSaved,
  onError,
}: TaskModalProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<TaskStatus>("Todo");
  const [deadline, setDeadline] = useState(getTodayWibString());
  const [assigneeId, setAssigneeId] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);

  const [activities, setActivities] = useState<TaskActivity[]>([]);
  const [loadingActivities, setLoadingActivities] = useState(false);

  useEffect(() => {
    if (!isOpen) return;

    if (task) {
      setTitle(task.title);
      setDescription(task.description ?? "");
      setStatus(task.status);
      setDeadline(task.deadline);
      setAssigneeId(task.assignee_id ? String(task.assignee_id) : "");

      setLoadingActivities(true);
      api
        .getTaskActivities(task.id)
        .then(setActivities)
        .catch(() => setActivities([]))
        .finally(() => setLoadingActivities(false));
    } else {
      setTitle("");
      setDescription("");
      setStatus("Todo");
      setDeadline(getTodayWibString());
      setAssigneeId(users[0] ? String(users[0].id) : "");
      setActivities([]);
    }
  }, [isOpen, task, users]);

  if (!isOpen) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      onError("Judul task wajib diisi.");
      return;
    }

    const payload: TaskPayload = {
      title: trimmedTitle,
      description: description.trim() ? description.trim() : null,
      status,
      deadline,
      assignee_id: assigneeId ? Number(assigneeId) : null,
    };

    setSubmitting(true);
    try {
      const saved = task
        ? await api.updateTask(task.id, payload)
        : await api.createTask(payload);
      await onSaved(saved, !task);
      onClose();
    } catch (err) {
      const msg =
        err instanceof ApiError ? err.message : "Gagal menyimpan task.";
      onError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-100 bg-white/95 px-6 py-4 backdrop-blur">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              {task ? "Detail & Edit Task" : "Tambah Task Baru"}
            </h2>
            <p className="text-xs text-slate-500">
              {task
                ? "Perubahan akan tercatat otomatis di timeline aktivitas."
                : "Isi detail task dan pilih anggota tim yang bertanggung jawab."}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
            aria-label="Tutup modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 px-6 py-5">
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Judul Task *
            </label>
            <input
              type="text"
              required
              maxLength={200}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Contoh: Implementasi Filter Query PostgreSQL"
              className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-teal-500 focus:bg-white focus:ring-2 focus:ring-teal-500/15"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Deskripsi
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Tambahkan detail pekerjaan atau kriteria selesai..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-teal-500 focus:bg-white focus:ring-2 focus:ring-teal-500/15"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as TaskStatus)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-2.5 text-sm text-slate-800 outline-none transition focus:border-teal-500 focus:bg-white focus:ring-2 focus:ring-teal-500/15"
              >
                {STATUS_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Deadline (WIB) *
              </label>
              <input
                type="date"
                required
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-2.5 text-sm text-slate-800 outline-none transition focus:border-teal-500 focus:bg-white focus:ring-2 focus:ring-teal-500/15"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Assignee
              </label>
              <select
                value={assigneeId}
                onChange={(e) => setAssigneeId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-2.5 text-sm text-slate-800 outline-none transition focus:border-teal-500 focus:bg-white focus:ring-2 focus:ring-teal-500/15"
              >
                <option value="">Belum ditugaskan</option>
                {users.map((user) => (
                  <option key={user.id} value={user.id}>
                    {user.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-700 disabled:opacity-60"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {task ? "Simpan Perubahan" : "Buat Task"}
            </button>
          </div>
        </form>

        {/* Activity Timeline (only in Edit/Detail mode) */}
        {task && (
          <div className="border-t border-slate-100 bg-slate-50/70 px-6 py-4">
            <div className="mb-3 flex items-center gap-2">
              <History className="h-4 w-4 text-teal-600" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                Riwayat Aktivitas (Timeline)
              </h3>
            </div>

            {loadingActivities ? (
              <div className="space-y-2">
                <div className="h-10 animate-pulse rounded-xl bg-slate-200/70" />
                <div className="h-10 animate-pulse rounded-xl bg-slate-200/70" />
              </div>
            ) : activities.length === 0 ? (
              <p className="text-xs text-slate-500">
                Belum ada catatan aktivitas pada task ini.
              </p>
            ) : (
              <ol className="space-y-2.5">
                {activities.map((act) => {
                  const badge = ACTION_BADGE[act.action] || ACTION_BADGE.updated;
                  return (
                    <li
                      key={act.id}
                      className="flex items-start justify-between gap-3 rounded-xl border border-slate-200/80 bg-white px-3.5 py-2.5 text-xs"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`rounded-md border px-1.5 py-0.5 text-[10px] font-semibold ${badge.style}`}
                          >
                            {badge.label}
                          </span>
                          <span className="font-semibold text-slate-800">
                            {act.actor_name}
                          </span>
                        </div>
                        <p className="text-slate-600">{act.description}</p>
                      </div>
                      <span className="shrink-0 text-[11px] text-slate-400">
                        {formatTimestampWib(act.created_at)}
                      </span>
                    </li>
                  );
                })}
              </ol>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
