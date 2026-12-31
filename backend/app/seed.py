from datetime import timedelta

from sqlalchemy.orm import Session

from app.core.database import now_wib, today_wib
from app.core.security import hash_password
from app.models.task import Task
from app.models.task_activity import TaskActivity
from app.models.user import User


def seed_data(db: Session) -> None:
    """Populate initial demo users, tasks, and task activities idempotently."""
    demo_users = [
        {
            "name": "Agil Pratama",
            "email": "agil@moonlay.com",
            "password": "password123",
        },
        {
            "name": "Siti Rahma",
            "email": "siti@moonlay.com",
            "password": "password123",
        },
        {
            "name": "Budi Santoso",
            "email": "budi@moonlay.com",
            "password": "password123",
        },
    ]

    users_by_email: dict[str, User] = {}
    for item in demo_users:
        existing = db.query(User).filter(User.email == item["email"]).first()
        if existing is None:
            user = User(
                name=item["name"],
                email=item["email"],
                password_hash=hash_password(item["password"]),
            )
            db.add(user)
            db.flush()
            users_by_email[item["email"]] = user
        else:
            users_by_email[item["email"]] = existing

    db.commit()

    # Skip task seeding if tasks already exist so restarts stay idempotent.
    if db.query(Task).count() > 0:
        return

    agil = users_by_email["agil@moonlay.com"]
    siti = users_by_email["siti@moonlay.com"]
    budi = users_by_email["budi@moonlay.com"]

    today = today_wib()
    base_time = now_wib()

    demo_tasks = [
        {
            "title": "Finalisasi Skema Database PostgreSQL & ERD",
            "description": "Melengkapi relasi tabel users, tasks, dan task_activities beserta cascade delete.",
            "status": "Done",
            "deadline": today - timedelta(days=2),
            "assignee": agil,
            "activities": [
                ("created", agil, "Agil Pratama membuat task ini", timedelta(days=4)),
                (
                    "status_changed",
                    agil,
                    "Agil Pratama mengubah status dari Todo menjadi In Progress",
                    timedelta(days=3),
                ),
                (
                    "status_changed",
                    agil,
                    "Agil Pratama mengubah status dari In Progress menjadi Done",
                    timedelta(days=2),
                ),
            ],
        },
        {
            "title": "Integrasi Endpoint Login JWT & Middleware Auth",
            "description": "Validasi password dengan bcrypt dan pembuatan bearer token menggunakan PyJWT.",
            "status": "Done",
            "deadline": today - timedelta(days=1),
            "assignee": siti,
            "activities": [
                ("created", agil, "Agil Pratama membuat task ini", timedelta(days=3)),
                (
                    "assignee_changed",
                    agil,
                    "Agil Pratama menugaskan task ke Siti Rahma",
                    timedelta(days=3) - timedelta(hours=2),
                ),
                (
                    "status_changed",
                    siti,
                    "Siti Rahma mengubah status dari Todo menjadi Done",
                    timedelta(days=1),
                ),
            ],
        },
        {
            "title": "Audit Keamanan Endpoint & Rate Limiting API",
            "description": "Review validasi input Pydantic serta memastikan endpoint sensitif terlindungi JWT.",
            "status": "In Progress",
            "deadline": today - timedelta(days=2),  # Overdue!
            "assignee": budi,
            "activities": [
                ("created", siti, "Siti Rahma membuat task ini", timedelta(days=4)),
                (
                    "status_changed",
                    budi,
                    "Budi Santoso mengubah status dari Todo menjadi In Progress",
                    timedelta(days=2),
                ),
            ],
        },
        {
            "title": "Perbaiki Responsive Layout Tabel Task di Mobile",
            "description": "Pastikan horizontal scroll dan badge deadline tetap rapi pada layar < 640px.",
            "status": "Todo",
            "deadline": today - timedelta(days=1),  # Overdue!
            "assignee": agil,
            "activities": [
                ("created", siti, "Siti Rahma membuat task ini", timedelta(days=2)),
            ],
        },
        {
            "title": "Implementasi Kanban Board & Drag-and-Drop Status",
            "description": "Menambahkan tampilan 3 kolom (Todo, In Progress, Done) dengan sinkronisasi real-time ke API.",
            "status": "In Progress",
            "deadline": today,  # Due today (WIB)!
            "assignee": agil,
            "activities": [
                ("created", agil, "Agil Pratama membuat task ini", timedelta(days=1)),
                (
                    "status_changed",
                    agil,
                    "Agil Pratama mengubah status dari Todo menjadi In Progress",
                    timedelta(hours=5),
                ),
            ],
        },
        {
            "title": "Testing Integrasi Gemini Function Calling Chatbot",
            "description": "Uji coba pertanyaan bahasa natural untuk query status, deadline hari ini, dan beban kerja.",
            "status": "Todo",
            "deadline": today,  # Due today (WIB)!
            "assignee": siti,
            "activities": [
                ("created", siti, "Siti Rahma membuat task ini", timedelta(hours=8)),
            ],
        },
        {
            "title": "Menyusun Dokumentasi Postman Collection & README",
            "description": "Lengkapi contoh request/response serta panduan zero-friction setup di Windows dan Linux.",
            "status": "Todo",
            "deadline": today + timedelta(days=3),
            "assignee": budi,
            "activities": [
                ("created", agil, "Agil Pratama membuat task ini", timedelta(hours=4)),
                (
                    "assignee_changed",
                    agil,
                    "Agil Pratama menugaskan task ke Budi Santoso",
                    timedelta(hours=3),
                ),
            ],
        },
    ]

    for item in demo_tasks:
        task = Task(
            title=item["title"],
            description=item["description"],
            status=item["status"],
            deadline=item["deadline"],
            assignee_id=item["assignee"].id,
        )
        db.add(task)
        db.flush()

        for action, actor, desc, age in item["activities"]:
            activity = TaskActivity(
                task_id=task.id,
                actor_id=actor.id,
                action=action,
                description=desc,
                created_at=base_time - age,
            )
            db.add(activity)

    db.commit()
