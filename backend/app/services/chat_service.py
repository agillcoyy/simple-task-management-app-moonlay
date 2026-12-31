from datetime import timezone, timedelta
from typing import Any

from fastapi import HTTPException, status
from google import genai
from google.genai import types
from sqlalchemy import and_, case, func, or_
from sqlalchemy.orm import Session, joinedload

from app.core.config import get_settings
from app.core.database import WIB_TZ, today_wib
from app.models.task import Task
from app.models.task_activity import TaskActivity
from app.models.user import User


def _serialize_task(task: Task) -> dict[str, Any]:
    return {
        "id": task.id,
        "title": task.title,
        "description": task.description or "",
        "status": task.status,
        "deadline": task.deadline.isoformat(),
        "assignee": task.assignee.name if task.assignee else "Belum ditugaskan",
    }


def _format_wib_timestamp(dt: Any) -> str:
    if dt is None:
        return "-"
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone(timedelta(hours=7)))
    return dt.astimezone(WIB_TZ).strftime("%Y-%m-%d %H:%M WIB")


def build_task_tools(db: Session, tools_used: list[str]) -> list[Any]:
    """Create database-bound Python tool functions for Gemini Function Calling."""

    def get_tasks_by_status(status: str = "unfinished") -> dict[str, Any]:
        """Mengambil daftar task berdasarkan status ('Todo', 'In Progress', 'Done') atau 'unfinished' untuk seluruh task yang belum selesai (Todo & In Progress).

        Args:
            status: Status task yang ingin dicari ('Todo', 'In Progress', 'Done', atau 'unfinished').
        """
        tools_used.append("get_tasks_by_status")
        normalized = (status or "unfinished").strip().lower()
        query = db.query(Task).options(joinedload(Task.assignee))

        if normalized in {"unfinished", "belum selesai", "aktif", "active", "open", ""}:
            query = query.filter(Task.status.in_(["Todo", "In Progress"]))
            label = "Belum Selesai (Todo & In Progress)"
        elif normalized == "todo":
            query = query.filter(Task.status == "Todo")
            label = "Todo"
        elif normalized in {"in progress", "in_progress", "progress"}:
            query = query.filter(Task.status == "In Progress")
            label = "In Progress"
        elif normalized == "done":
            query = query.filter(Task.status == "Done")
            label = "Done"
        else:
            return {
                "filter": status,
                "count": 0,
                "tasks": [],
                "note": "Status tidak dikenali. Gunakan Todo, In Progress, Done, atau unfinished.",
            }

        tasks = query.order_by(Task.deadline.asc(), Task.id.desc()).all()
        return {
            "filter": label,
            "count": len(tasks),
            "tasks": [_serialize_task(t) for t in tasks],
        }

    def get_tasks_summary() -> dict[str, Any]:
        """Menghitung ringkasan jumlah task per status (Todo, In Progress, Done), total task, task jatuh tempo hari ini (WIB), dan task overdue."""
        tools_used.append("get_tasks_summary")
        today = today_wib()

        rows = db.query(Task.status, func.count(Task.id)).group_by(Task.status).all()
        counts = {row[0]: int(row[1]) for row in rows}
        todo = counts.get("Todo", 0)
        in_progress = counts.get("In Progress", 0)
        done = counts.get("Done", 0)

        agg = (
            db.query(
                func.coalesce(
                    func.sum(
                        case(
                            (and_(Task.deadline == today, Task.status != "Done"), 1),
                            else_=0,
                        )
                    ),
                    0,
                ),
                func.coalesce(
                    func.sum(
                        case(
                            (and_(Task.deadline < today, Task.status != "Done"), 1),
                            else_=0,
                        )
                    ),
                    0,
                ),
            )
            .one()
        )

        return {
            "today_wib": today.isoformat(),
            "total": todo + in_progress + done,
            "Todo": todo,
            "In Progress": in_progress,
            "Done": done,
            "due_today_active": int(agg[0]),
            "overdue": int(agg[1]),
        }

    def get_tasks_due_today() -> dict[str, Any]:
        """Mengambil daftar task yang memiliki deadline pada tanggal hari ini (zona waktu Asia/Jakarta / WIB)."""
        tools_used.append("get_tasks_due_today")
        today = today_wib()
        tasks = (
            db.query(Task)
            .options(joinedload(Task.assignee))
            .filter(Task.deadline == today)
            .order_by(Task.status.asc(), Task.id.desc())
            .all()
        )
        return {
            "today_wib": today.isoformat(),
            "count": len(tasks),
            "tasks": [_serialize_task(t) for t in tasks],
        }

    def get_overdue_tasks() -> dict[str, Any]:
        """Mengambil daftar task yang sudah melewati tanggal deadline (WIB) dan statusnya belum Done."""
        tools_used.append("get_overdue_tasks")
        today = today_wib()
        tasks = (
            db.query(Task)
            .options(joinedload(Task.assignee))
            .filter(Task.deadline < today, Task.status != "Done")
            .order_by(Task.deadline.asc(), Task.id.desc())
            .all()
        )
        return {
            "today_wib": today.isoformat(),
            "count": len(tasks),
            "tasks": [_serialize_task(t) for t in tasks],
        }

    def search_task_by_title(keyword: str) -> dict[str, Any]:
        """Mencari task berdasarkan kata kunci pada judul atau deskripsi beserta detail assignee dan statusnya.

        Args:
            keyword: Kata kunci judul atau deskripsi task yang ingin dicari.
        """
        tools_used.append("search_task_by_title")
        clean_kw = (keyword or "").strip()
        if not clean_kw:
            return {"keyword": "", "count": 0, "tasks": []}

        pattern = f"%{clean_kw}%"
        tasks = (
            db.query(Task)
            .options(joinedload(Task.assignee))
            .filter(or_(Task.title.ilike(pattern), Task.description.ilike(pattern)))
            .order_by(Task.deadline.asc(), Task.id.desc())
            .all()
        )
        return {
            "keyword": clean_kw,
            "count": len(tasks),
            "tasks": [_serialize_task(t) for t in tasks],
        }

    def get_assignee_workload() -> dict[str, Any]:
        """Menghitung jumlah task aktif (status Todo atau In Progress) per assignee untuk analisis beban kerja tim."""
        tools_used.append("get_assignee_workload")
        rows = (
            db.query(
                User.id,
                User.name,
                User.email,
                func.count(Task.id).label("active_tasks"),
                func.coalesce(
                    func.sum(case((Task.status == "Todo", 1), else_=0)),
                    0,
                ).label("todo_count"),
                func.coalesce(
                    func.sum(case((Task.status == "In Progress", 1), else_=0)),
                    0,
                ).label("in_progress_count"),
            )
            .outerjoin(
                Task,
                and_(
                    Task.assignee_id == User.id,
                    Task.status.in_(["Todo", "In Progress"]),
                ),
            )
            .group_by(User.id, User.name, User.email)
            .order_by(func.count(Task.id).desc(), User.name.asc())
            .all()
        )

        workload = [
            {
                "user_id": row.id,
                "name": row.name,
                "email": row.email,
                "active_tasks": int(row.active_tasks),
                "todo": int(row.todo_count),
                "in_progress": int(row.in_progress_count),
            }
            for row in rows
        ]
        return {"workload": workload}

    def get_task_activities(keyword: str) -> dict[str, Any]:
        """Menampilkan riwayat aktivitas perubahan terbaru (siapa yang membuat/mengubah) pada task yang cocok dengan kata kunci.

        Args:
            keyword: Kata kunci judul task yang ingin dilihat riwayat perubahannya.
        """
        tools_used.append("get_task_activities")
        clean_kw = (keyword or "").strip()
        if not clean_kw:
            return {"keyword": "", "matches": []}

        pattern = f"%{clean_kw}%"
        matched_tasks = (
            db.query(Task)
            .filter(Task.title.ilike(pattern))
            .order_by(Task.id.desc())
            .limit(3)
            .all()
        )

        results = []
        for task in matched_tasks:
            activities = (
                db.query(TaskActivity)
                .options(joinedload(TaskActivity.actor))
                .filter(TaskActivity.task_id == task.id)
                .order_by(TaskActivity.created_at.desc(), TaskActivity.id.desc())
                .limit(10)
                .all()
            )
            results.append(
                {
                    "task_id": task.id,
                    "title": task.title,
                    "status": task.status,
                    "activities": [
                        {
                            "actor": act.actor.name if act.actor else "System",
                            "action": act.action,
                            "description": act.description,
                            "timestamp": _format_wib_timestamp(act.created_at),
                        }
                        for act in activities
                    ],
                }
            )

        return {"keyword": clean_kw, "matches": results}

    return [
        get_tasks_by_status,
        get_tasks_summary,
        get_tasks_due_today,
        get_overdue_tasks,
        search_task_by_title,
        get_assignee_workload,
        get_task_activities,
    ]


def ask_task_assistant(message: str, db: Session) -> tuple[str, list[str]]:
    """Run Gemini Function Calling against live task data in PostgreSQL."""
    settings = get_settings()
    api_key = (settings.GEMINI_API_KEY or "").strip()
    if not api_key or api_key == "your_gemini_api_key_here":
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=(
                "GEMINI_API_KEY belum dikonfigurasi di file .env backend. "
                "Tambahkan API key Google Gemini terlebih dahulu untuk menggunakan AI Assistant."
            ),
        )

    tools_used: list[str] = []
    tools = build_task_tools(db, tools_used)
    today_str = today_wib().isoformat()

    system_instruction = (
        f"Kamu adalah Asisten AI Task Management untuk Moonlay Technologies. "
        f"Tanggal hari ini (zona waktu WIB / Asia/Jakarta) adalah {today_str}.\n"
        "Aturan wajib:\n"
        "1. Selalu gunakan tool function yang tersedia untuk membaca data real-time dari database sebelum menjawab pertanyaan tentang task, status, deadline, assignee, beban kerja, atau riwayat perubahan.\n"
        "2. Jawab dalam bahasa Indonesia yang ringkas, jelas, ramah, dan faktual berdasarkan hasil tool. Jangan pernah mengarang data yang tidak ada di hasil tool.\n"
        "3. Format daftar task dengan Markdown yang rapi (gunakan bullet list atau tabel Markdown ringkas). Gunakan label status persis: `Todo`, `In Progress`, atau `Done`.\n"
        "4. Jika data kosong atau tidak ditemukan, sampaikan dengan sopan."
    )

    try:
        client = genai.Client(api_key=api_key)
        response = client.models.generate_content(
            model=settings.GEMINI_MODEL or "gemini-2.5-flash",
            contents=message,
            config=types.GenerateContentConfig(
                system_instruction=system_instruction,
                tools=tools,
                temperature=0.2,
                automatic_function_calling=types.AutomaticFunctionCallingConfig(
                    maximum_remote_calls=5
                ),
            ),
        )
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Gagal menghubungi layanan Google Gemini: {exc}",
        ) from exc

    reply_text = (response.text or "").strip()
    if not reply_text:
        reply_text = "Maaf, saya tidak dapat menyusun jawaban saat ini. Silakan coba tanyakan ulang."

    # Deduplicate tools_used while preserving execution order
    unique_tools = list(dict.fromkeys(tools_used))
    return reply_text, unique_tools
