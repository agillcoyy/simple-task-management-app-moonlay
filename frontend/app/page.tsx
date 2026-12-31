"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckSquare, LogOut, Plus, RefreshCw } from "lucide-react";
import { AiChatbot } from "@/components/AiChatbot";
import { DeleteConfirmModal } from "@/components/DeleteConfirmModal";
import { FilterBar } from "@/components/FilterBar";
import { KanbanBoard } from "@/components/KanbanBoard";
import { SummarySkeleton, TaskListSkeleton } from "@/components/LoadingSkeleton";
import { SummaryCards } from "@/components/SummaryCards";
import { TaskModal } from "@/components/TaskModal";
import { TaskTable } from "@/components/TaskTable";
import { ToastContainer, type ToastItem, type ToastTone } from "@/components/Toast";
import {
  api,
  ApiError,
  clearAuthSession,
  getStoredToken,
  getStoredUser,
} from "@/lib/api";
import type { Task, TaskFilters, TaskStatus, TaskSummary, User } from "@/lib/types";

export default function DashboardPage() {
  const router = useRouter();
  const [authReady, setAuthReady] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);

  const [users, setUsers] = useState<User[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [summary, setSummary] = useState<TaskSummary | null>(null);

  const [filters, setFilters] = useState<TaskFilters>({
    search: "",
    status: "",
    assignee_id: "",
    overdue: false,
  });
  const [viewMode, setViewMode] = useState<"table" | "kanban">("kanban");

  const [loadingTasks, setLoadingTasks] = useState(true);
  const [loadingSummary, setLoadingSummary] = useState(true);
  const [updatingTaskId, setUpdatingTaskId] = useState<number | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [deletingTask, setDeletingTask] = useState<Task | null>(null);
  const [deletingLoading, setDeletingLoading] = useState(false);

  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const toastCounter = useRef(0);

  const pushToast = useCallback((message: string, tone: ToastTone = "info") => {
    const id = ++toastCounter.current;
    setToasts((prev) => [...prev, { id, message, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3500);
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Route guard
  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      router.replace("/login");
      return;
    }
    setCurrentUser(getStoredUser());
    setAuthReady(true);
  }, [router]);

  const fetchSummary = useCallback(async () => {
    setLoadingSummary(true);
    try {
      const data = await api.getTasksSummary();
      setSummary(data);
    } catch (err) {
      if (err instanceof ApiError && err.status !== 401) {
        pushToast(err.message, "error");
      }
    } finally {
      setLoadingSummary(false);
    }
  }, [pushToast]);

  const fetchTasks = useCallback(
    async (activeFilters: TaskFilters) => {
      setLoadingTasks(true);
      try {
        const data = await api.getTasks(activeFilters);
        setTasks(data);
      } catch (err) {
        if (err instanceof ApiError && err.status !== 401) {
          pushToast(err.message, "error");
        }
      } finally {
        setLoadingTasks(false);
      }
    },
    [pushToast]
  );

  // Initial load: users + summary
  useEffect(() => {
    if (!authReady) return;
    api
      .getUsers()
      .then(setUsers)
      .catch((err) => {
        if (err instanceof ApiError && err.status !== 401) {
          pushToast(err.message, "error");
        }
      });
    void fetchSummary();
  }, [authReady, fetchSummary, pushToast]);

  // Debounced task fetch whenever filters change
  useEffect(() => {
    if (!authReady) return;
    const timer = setTimeout(() => {
      void fetchTasks(filters);
    }, 200);
    return () => clearTimeout(timer);
  }, [authReady, filters, fetchTasks]);

  const handleKanbanStatusChange = async (task: Task, newStatus: TaskStatus) => {
    setUpdatingTaskId(task.id);
    const previousTasks = tasks;
    // Optimistic update
    setTasks((prev) =>
      prev.map((item) =>
        item.id === task.id ? { ...item, status: newStatus } : item
      )
    );

    try {
      await api.updateTask(task.id, { status: newStatus });
      pushToast(`Status "${task.title}" diubah ke ${newStatus}.`, "success");
      await Promise.all([fetchTasks(filters), fetchSummary()]);
    } catch (err) {
      setTasks(previousTasks);
      pushToast(
        err instanceof ApiError ? err.message : "Gagal memperbarui status task.",
        "error"
      );
    } finally {
      setUpdatingTaskId(null);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deletingTask) return;
    setDeletingLoading(true);
    try {
      await api.deleteTask(deletingTask.id);
      pushToast(`Task "${deletingTask.title}" berhasil dihapus.`, "success");
      setDeletingTask(null);
      await Promise.all([fetchTasks(filters), fetchSummary()]);
    } catch (err) {
      pushToast(
        err instanceof ApiError ? err.message : "Gagal menghapus task.",
        "error"
      );
    } finally {
      setDeletingLoading(false);
    }
  };

  const handleLogout = () => {
    clearAuthSession();
    router.replace("/login");
  };

  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-500">
        Memeriksa sesi login...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />

      {/* Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-600 text-white shadow-sm">
              <CheckSquare className="h-4 w-4" />
            </div>
            <div>
              <h1 className="text-base font-bold tracking-tight text-slate-900">
                Moonlay Task Manager
              </h1>
              <p className="hidden text-xs text-slate-500 sm:block">
                Simple Task Workspace • Zona Waktu WIB (Asia/Jakarta)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {currentUser && (
              <div className="hidden items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 sm:flex">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-teal-600 text-xs font-bold text-white">
                  {currentUser.name.charAt(0).toUpperCase()}
                </span>
                <div className="text-xs">
                  <p className="font-semibold text-slate-800">{currentUser.name}</p>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                setEditingTask(null);
                setModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-teal-700 sm:text-sm"
            >
              <Plus className="h-4 w-4" />
              <span>Tambah Task</span>
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 sm:text-sm"
              title="Keluar"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Keluar</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl space-y-5 px-4 py-6 pb-24 sm:px-6">
        {/* Summary Section */}
        <section className="space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Ringkasan Progres Tim
            </h2>
            <button
              type="button"
              onClick={() => void Promise.all([fetchSummary(), fetchTasks(filters)])}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-slate-500 transition hover:bg-slate-200/60 hover:text-slate-700"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Muat ulang
            </button>
          </div>

          {loadingSummary || !summary ? (
            <SummarySkeleton />
          ) : (
            <SummaryCards summary={summary} />
          )}
        </section>

        {/* Filter & View Switcher */}
        <FilterBar
          filters={filters}
          users={users}
          viewMode={viewMode}
          onChangeFilters={setFilters}
          onChangeViewMode={setViewMode}
        />

        {/* Task List / Kanban */}
        <section>
          {loadingTasks ? (
            <TaskListSkeleton mode={viewMode} />
          ) : viewMode === "table" ? (
            <TaskTable
              tasks={tasks}
              onEdit={(task) => {
                setEditingTask(task);
                setModalOpen(true);
              }}
              onDelete={setDeletingTask}
            />
          ) : (
            <KanbanBoard
              tasks={tasks}
              updatingTaskId={updatingTaskId}
              onStatusChange={handleKanbanStatusChange}
              onEdit={(task) => {
                setEditingTask(task);
                setModalOpen(true);
              }}
              onDelete={setDeletingTask}
            />
          )}
        </section>
      </main>

      {/* Modals & Floating Chatbot */}
      <TaskModal
        isOpen={modalOpen}
        task={editingTask}
        users={users}
        onClose={() => setModalOpen(false)}
        onSaved={async (_, isNew) => {
          pushToast(
            isNew ? "Task baru berhasil dibuat." : "Task berhasil diperbarui.",
            "success"
          );
          await Promise.all([fetchTasks(filters), fetchSummary()]);
        }}
        onError={(msg) => pushToast(msg, "error")}
      />

      <DeleteConfirmModal
        task={deletingTask}
        deleting={deletingLoading}
        onCancel={() => setDeletingTask(null)}
        onConfirm={() => void handleDeleteConfirm()}
      />

      <AiChatbot />
    </div>
  );
}
