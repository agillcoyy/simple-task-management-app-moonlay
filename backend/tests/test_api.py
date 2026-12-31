from datetime import timedelta

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.core.database import today_wib
from app.models.task import Task
from app.models.task_activity import TaskActivity
from app.models.user import User
from app.services.chat_service import build_task_tools


def test_login_success_and_wrong_password(
    client: TestClient, test_users: dict[str, User]
) -> None:
    # Valid credentials -> 200 + JWT token + user data without password_hash
    res_ok = client.post(
        "/auth/login",
        json={"email": "agil@moonlay.com", "password": "password123"},
    )
    assert res_ok.status_code == 200
    body = res_ok.json()
    assert "access_token" in body and len(body["access_token"]) > 20
    assert body["token_type"] == "bearer"
    assert body["user"]["email"] == "agil@moonlay.com"
    assert "password_hash" not in body["user"]

    # Wrong password -> 401
    res_bad = client.post(
        "/auth/login",
        json={"email": "agil@moonlay.com", "password": "wrongpassword"},
    )
    assert res_bad.status_code == 401


def test_protected_endpoints_require_jwt(client: TestClient) -> None:
    protected_calls = [
        ("GET", "/users"),
        ("GET", "/tasks"),
        ("GET", "/tasks/summary"),
        ("GET", "/tasks/1"),
        ("GET", "/tasks/1/activities"),
        ("POST", "/tasks"),
        ("POST", "/chat"),
    ]
    for method, path in protected_calls:
        res = client.request(method, path)
        assert res.status_code == 401, f"Expected 401 for {method} {path}, got {res.status_code}"

    # Invalid bearer token should also return 401
    res_invalid = client.get(
        "/tasks",
        headers={"Authorization": "Bearer invalid.jwt.token"},
    )
    assert res_invalid.status_code == 401


def test_task_full_crud_flow(
    client: TestClient,
    auth_headers: dict[str, str],
    test_users: dict[str, User],
) -> None:
    due_date = (today_wib() + timedelta(days=2)).isoformat()

    # Create (POST /tasks)
    create_res = client.post(
        "/tasks",
        headers=auth_headers,
        json={
            "title": "Bangun API Task CRUD",
            "description": "Implementasi endpoint CRUD task dengan FastAPI",
            "status": "Todo",
            "deadline": due_date,
            "assignee_id": test_users["agil"].id,
        },
    )
    assert create_res.status_code == 201
    created = create_res.json()
    task_id = created["id"]
    assert created["title"] == "Bangun API Task CRUD"
    assert created["status"] == "Todo"
    assert created["assignee"]["name"] == "Agil Pratama"

    # Read (GET /tasks/{id})
    get_res = client.get(f"/tasks/{task_id}", headers=auth_headers)
    assert get_res.status_code == 200
    assert get_res.json()["id"] == task_id

    # Update (PUT /tasks/{id})
    update_res = client.put(
        f"/tasks/{task_id}",
        headers=auth_headers,
        json={
            "title": "Bangun API Task CRUD v2",
            "status": "In Progress",
            "assignee_id": test_users["siti"].id,
        },
    )
    assert update_res.status_code == 200
    updated = update_res.json()
    assert updated["title"] == "Bangun API Task CRUD v2"
    assert updated["status"] == "In Progress"
    assert updated["assignee"]["name"] == "Siti Rahma"

    # Delete (DELETE /tasks/{id})
    del_res = client.delete(f"/tasks/{task_id}", headers=auth_headers)
    assert del_res.status_code == 200

    # Verify deleted -> 404
    after_del = client.get(f"/tasks/{task_id}", headers=auth_headers)
    assert after_del.status_code == 404


def test_task_filters_and_summary_aggregation(
    client: TestClient,
    auth_headers: dict[str, str],
    test_users: dict[str, User],
    db_session: Session,
) -> None:
    today = today_wib()
    tasks = [
        Task(
            title="Fix Login Bug",
            description="Perbaiki validasi JWT",
            status="Todo",
            deadline=today - timedelta(days=2),  # overdue
            assignee_id=test_users["agil"].id,
        ),
        Task(
            title="Build Kanban Board",
            description="Drag and drop antar kolom",
            status="In Progress",
            deadline=today,  # due today
            assignee_id=test_users["siti"].id,
        ),
        Task(
            title="Setup Docker Postgres",
            description="Konfigurasi PostgreSQL 16 dan Adminer",
            status="Done",
            deadline=today - timedelta(days=3),  # past deadline but Done -> NOT overdue
            assignee_id=test_users["agil"].id,
        ),
    ]
    db_session.add_all(tasks)
    db_session.commit()

    # Filter by status
    res_todo = client.get("/tasks?status=Todo", headers=auth_headers)
    assert res_todo.status_code == 200
    assert len(res_todo.json()) == 1
    assert res_todo.json()[0]["title"] == "Fix Login Bug"

    # Filter by case-insensitive search (matches description too)
    res_search = client.get("/tasks?search=kanban", headers=auth_headers)
    assert res_search.status_code == 200
    assert len(res_search.json()) == 1
    assert res_search.json()[0]["title"] == "Build Kanban Board"

    # Filter by overdue=true (Done tasks must NOT appear)
    res_overdue = client.get("/tasks?overdue=true", headers=auth_headers)
    assert res_overdue.status_code == 200
    overdue_items = res_overdue.json()
    assert len(overdue_items) == 1
    assert overdue_items[0]["title"] == "Fix Login Bug"

    # Summary aggregation
    res_summary = client.get("/tasks/summary", headers=auth_headers)
    assert res_summary.status_code == 200
    summary = res_summary.json()
    assert summary == {
        "total": 3,
        "todo": 1,
        "in_progress": 1,
        "done": 1,
        "due_today": 1,
        "overdue": 1,
    }


def test_nonexistent_task_returns_404(
    client: TestClient, auth_headers: dict[str, str]
) -> None:
    assert client.get("/tasks/99999", headers=auth_headers).status_code == 404
    assert (
        client.put("/tasks/99999", headers=auth_headers, json={"status": "Done"}).status_code
        == 404
    )
    assert client.delete("/tasks/99999", headers=auth_headers).status_code == 404
    assert client.get("/tasks/99999/activities", headers=auth_headers).status_code == 404


def test_get_users_excludes_password_hash(
    client: TestClient,
    auth_headers: dict[str, str],
    test_users: dict[str, User],
) -> None:
    res = client.get("/users", headers=auth_headers)
    assert res.status_code == 200
    users = res.json()
    assert len(users) == 2
    for user in users:
        assert "id" in user
        assert "name" in user
        assert "email" in user
        assert "password_hash" not in user


def test_task_activities_logging_and_cascade_delete(
    client: TestClient,
    auth_headers: dict[str, str],
    test_users: dict[str, User],
    db_session: Session,
) -> None:
    # 1. POST /tasks creates initial 'created' activity
    create_res = client.post(
        "/tasks",
        headers=auth_headers,
        json={
            "title": "Implementasi Activity Log",
            "description": "Catat perubahan task",
            "status": "Todo",
            "deadline": today_wib().isoformat(),
            "assignee_id": test_users["agil"].id,
        },
    )
    assert create_res.status_code == 201
    task_id = create_res.json()["id"]

    # 2. PUT /tasks/{id} changing status, assignee, and title logs distinct activities
    put_res = client.put(
        f"/tasks/{task_id}",
        headers=auth_headers,
        json={
            "title": "Implementasi Activity Log & Cascade",
            "status": "In Progress",
            "assignee_id": test_users["siti"].id,
        },
    )
    assert put_res.status_code == 200

    # 3. GET /tasks/{id}/activities returns activities ordered newest first with actor_name
    act_res = client.get(f"/tasks/{task_id}/activities", headers=auth_headers)
    assert act_res.status_code == 200
    activities = act_res.json()
    actions = {a["action"] for a in activities}
    assert {"created", "updated", "status_changed", "assignee_changed"}.issubset(actions)
    assert all(a["actor_name"] == "Agil Pratama" for a in activities)

    # 4. DELETE /tasks/{id} cascades to task_activities without FK constraint errors
    del_res = client.delete(f"/tasks/{task_id}", headers=auth_headers)
    assert del_res.status_code == 200
    remaining_activities = (
        db_session.query(TaskActivity).filter(TaskActivity.task_id == task_id).all()
    )
    assert remaining_activities == []


def test_chat_missing_api_key_and_tool_functions(
    client: TestClient,
    auth_headers: dict[str, str],
    test_users: dict[str, User],
    db_session: Session,
    monkeypatch,
) -> None:
    monkeypatch.setenv("GEMINI_API_KEY", "")
    from app.core.config import get_settings

    get_settings.cache_clear()
    res = client.post("/chat", headers=auth_headers, json={"message": "Ada task overdue?"})
    assert res.status_code == 503
    assert "GEMINI_API_KEY" in res.json()["detail"]

    # Verify all 7 Gemini Function Calling Python tools work cleanly against DB
    today = today_wib()
    task = Task(
        title="Review PR Backend",
        description="Cek query SQLAlchemy",
        status="In Progress",
        deadline=today,
        assignee_id=test_users["agil"].id,
    )
    db_session.add(task)
    db_session.commit()

    tools_used: list[str] = []
    tools = {fn.__name__: fn for fn in build_task_tools(db_session, tools_used)}
    assert tools["get_tasks_summary"]()["In Progress"] == 1
    assert tools["get_tasks_due_today"]()["count"] == 1
    assert tools["get_tasks_by_status"]("unfinished")["count"] == 1
    assert tools["get_overdue_tasks"]()["count"] == 0
    assert tools["search_task_by_title"]("PR")["count"] == 1
    assert tools["get_assignee_workload"]()["workload"][0]["active_tasks"] == 1
    assert len(tools["get_task_activities"]("PR")["matches"]) == 1


def test_register_new_user_and_duplicate_email(
    client: TestClient, test_users: dict[str, User]
) -> None:
    # Register new user -> 201 + JWT token
    reg_res = client.post(
        "/auth/register",
        json={
            "name": "Dewi Lestari",
            "email": "Dewi@Moonlay.com",
            "password": "secret123",
        },
    )
    assert reg_res.status_code == 201
    reg_body = reg_res.json()
    assert "access_token" in reg_body
    assert reg_body["user"]["name"] == "Dewi Lestari"
    assert reg_body["user"]["email"] == "dewi@moonlay.com"
    assert "password_hash" not in reg_body["user"]

    # Duplicate email -> 409
    dup_res = client.post(
        "/auth/register",
        json={
            "name": "Agil Duplikat",
            "email": "agil@moonlay.com",
            "password": "password123",
        },
    )
    assert dup_res.status_code == 409

    # Newly registered user can access protected /users endpoint
    token = reg_body["access_token"]
    users_res = client.get("/users", headers={"Authorization": f"Bearer {token}"})
    assert users_res.status_code == 200
    emails = {u["email"] for u in users_res.json()}
    assert "dewi@moonlay.com" in emails
