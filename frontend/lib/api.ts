import type {
  ChatResponse,
  LoginResponse,
  Task,
  TaskActivity,
  TaskFilters,
  TaskPayload,
  TaskSummary,
  User,
} from "./types";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://localhost:8000";

const TOKEN_STORAGE_KEY = "moonlay_jwt_token";
const USER_STORAGE_KEY = "moonlay_current_user";

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function getStoredUser(): User | null {
  if (typeof window === "undefined") return null;
  const raw = localStorage.getItem(USER_STORAGE_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as User;
  } catch {
    return null;
  }
}

export function setAuthSession(token: string, user: User): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(TOKEN_STORAGE_KEY, token);
  localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
}

export function clearAuthSession(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(TOKEN_STORAGE_KEY);
  localStorage.removeItem(USER_STORAGE_KEY);
}

interface RequestOptions extends RequestInit {
  skipAuth?: boolean;
}

/**
 * Centralized fetch wrapper acting as request/response JWT interceptor.
 */
async function apiRequest<T>(
  path: string,
  options: RequestOptions = {}
): Promise<T> {
  const { skipAuth = false, headers: customHeaders, ...rest } = options;

  const headers = new Headers(customHeaders);
  if (!headers.has("Content-Type") && rest.body) {
    headers.set("Content-Type", "application/json");
  }

  // Request interceptor: inject Bearer JWT token
  if (!skipAuth) {
    const token = getStoredToken();
    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...rest,
    headers,
  });

  // Response interceptor: handle 401 globally on protected routes
  if (response.status === 401 && !skipAuth) {
    clearAuthSession();
    if (
      typeof window !== "undefined" &&
      !window.location.pathname.startsWith("/login")
    ) {
      window.location.href = "/login";
    }
  }

  if (!response.ok) {
    let errorMessage = `Terjadi kesalahan (${response.status})`;
    try {
      const errData = (await response.json()) as { detail?: string };
      if (errData?.detail) {
        errorMessage =
          typeof errData.detail === "string"
            ? errData.detail
            : JSON.stringify(errData.detail);
      }
    } catch {
      // Fallback to generic message if response body is not JSON
    }
    throw new ApiError(errorMessage, response.status);
  }

  return (await response.json()) as T;
}

export const api = {
  login(email: string, password: string): Promise<LoginResponse> {
    return apiRequest<LoginResponse>("/auth/login", {
      method: "POST",
      skipAuth: true,
      body: JSON.stringify({ email, password }),
    });
  },

  register(name: string, email: string, password: string): Promise<LoginResponse> {
    return apiRequest<LoginResponse>("/auth/register", {
      method: "POST",
      skipAuth: true,
      body: JSON.stringify({ name, email, password }),
    });
  },

  getUsers(): Promise<User[]> {
    return apiRequest<User[]>("/users");
  },

  getTasksSummary(): Promise<TaskSummary> {
    return apiRequest<TaskSummary>("/tasks/summary");
  },

  getTasks(filters: TaskFilters = {}): Promise<Task[]> {
    const params = new URLSearchParams();
    if (filters.status) params.set("status", filters.status);
    if (filters.assignee_id) params.set("assignee_id", String(filters.assignee_id));
    if (filters.search?.trim()) params.set("search", filters.search.trim());
    if (filters.overdue) params.set("overdue", "true");

    const qs = params.toString();
    return apiRequest<Task[]>(`/tasks${qs ? `?${qs}` : ""}`);
  },

  getTask(id: number): Promise<Task> {
    return apiRequest<Task>(`/tasks/${id}`);
  },

  createTask(payload: TaskPayload): Promise<Task> {
    return apiRequest<Task>("/tasks", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  updateTask(id: number, payload: Partial<TaskPayload>): Promise<Task> {
    return apiRequest<Task>(`/tasks/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  },

  deleteTask(id: number): Promise<{ message: string; id: number }> {
    return apiRequest<{ message: string; id: number }>(`/tasks/${id}`, {
      method: "DELETE",
    });
  },

  getTaskActivities(id: number): Promise<TaskActivity[]> {
    return apiRequest<TaskActivity[]>(`/tasks/${id}/activities`);
  },

  sendChatMessage(message: string): Promise<ChatResponse> {
    return apiRequest<ChatResponse>("/chat", {
      method: "POST",
      body: JSON.stringify({ message }),
    });
  },
};
