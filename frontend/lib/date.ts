import type { TaskStatus } from "./types";

const JAKARTA_TZ = "Asia/Jakarta";

/**
 * Returns today's calendar date in WIB (Asia/Jakarta) as YYYY-MM-DD.
 */
export function getTodayWibString(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: JAKARTA_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

/**
 * Formats a YYYY-MM-DD date string into readable Indonesian date (e.g. "30 Des 2026").
 */
export function formatDateIndo(dateStr: string): string {
  if (!dateStr) return "-";
  const [year, month, day] = dateStr.split("-").map(Number);
  if (!year || !month || !day) return dateStr;
  const date = new Date(Date.UTC(year, month - 1, day));
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

/**
 * Formats an ISO datetime timestamp into WIB (Asia/Jakarta).
 */
export function formatTimestampWib(isoStr: string): string {
  if (!isoStr) return "-";
  const date = new Date(isoStr);
  if (Number.isNaN(date.getTime())) return isoStr;
  const formatted = new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: JAKARTA_TZ,
  }).format(date);
  return `${formatted} WIB`;
}

export type DeadlineTone = "overdue" | "today" | "done" | "upcoming";

export interface DeadlineBadgeMeta {
  label: string;
  dateLabel: string;
  tone: DeadlineTone;
}

/**
 * Computes Smart Deadline Badge state based on WIB date and task status.
 */
export function getDeadlineBadgeMeta(
  deadline: string,
  status: TaskStatus
): DeadlineBadgeMeta {
  const todayWib = getTodayWibString();
  const dateLabel = formatDateIndo(deadline);

  if (status === "Done") {
    return { label: "Selesai", dateLabel, tone: "done" };
  }
  if (deadline < todayWib) {
    return { label: "Overdue", dateLabel, tone: "overdue" };
  }
  if (deadline === todayWib) {
    return { label: "Hari Ini", dateLabel, tone: "today" };
  }
  return { label: "Terjadwal", dateLabel, tone: "upcoming" };
}
