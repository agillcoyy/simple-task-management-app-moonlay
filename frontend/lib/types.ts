export type TaskStatus = "Todo" | "In Progress" | "Done";

export interface User {
  id: number;
  name: string;
  email: string;
  created_at?: string;
}

export interface LoginResponse {
  access_token: string;
  token_type: string;
  user: User;
}

export interface Task {
  id: number;
  title: string;
  description: string | null;
  status: TaskStatus;
  deadline: string; // YYYY-MM-DD
  assignee_id: number | null;
  assignee: {
    id: number;
    name: string;
    email: string;
  } | null;
  created_at: string;
  updated_at: string;
}

export interface TaskSummary {
  total: number;
  todo: number;
  in_progress: number;
  done: number;
  due_today: number;
  overdue: number;
}

export interface TaskActivity {
  id: number;
  task_id: number;
  actor_id: number;
  actor_name: string;
  action: "created" | "updated" | "status_changed" | "assignee_changed" | string;
  description: string;
  created_at: string;
}

export interface TaskFilters {
  status?: TaskStatus | "";
  assignee_id?: number | "";
  search?: string;
  overdue?: boolean;
}

export interface TaskPayload {
  title: string;
  description: string | null;
  status: TaskStatus;
  deadline: string;
  assignee_id: number | null;
}

export interface ChatResponse {
  reply: string;
  tools_used: string[];
}
