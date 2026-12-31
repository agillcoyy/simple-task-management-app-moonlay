from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import and_, case, func, or_
from sqlalchemy.orm import Session, joinedload

from app.core.database import get_db, today_wib
from app.core.security import get_current_user
from app.models.task import Task
from app.models.task_activity import TaskActivity
from app.models.user import User
from app.schemas.task import (
    TaskCreate,
    TaskResponse,
    TaskStatus,
    TaskSummaryResponse,
    TaskUpdate,
)
from app.schemas.task_activity import TaskActivityResponse

router = APIRouter(prefix="/tasks", tags=["Tasks"])


def _get_task_or_404(db: Session, task_id: int) -> Task:
    task = (
        db.query(Task)
        .options(joinedload(Task.assignee))
        .filter(Task.id == task_id)
        .first()
    )
    if task is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Task dengan ID {task_id} tidak ditemukan.",
        )
    return task


def _validate_assignee(db: Session, assignee_id: int | None) -> User | None:
    if assignee_id is None:
        return None
    assignee = db.query(User).filter(User.id == assignee_id).first()
    if assignee is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Assignee dengan ID {assignee_id} tidak ditemukan.",
        )
    return assignee


# IMPORTANT: /tasks/summary MUST be registered BEFORE /tasks/{task_id}.
@router.get("/summary", response_model=TaskSummaryResponse)
def get_tasks_summary(
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> TaskSummaryResponse:
    """Return SQL-aggregated task counts grouped by status, due today (WIB), and overdue."""
    today = today_wib()

    status_rows = (
        db.query(Task.status, func.count(Task.id))
        .group_by(Task.status)
        .all()
    )
    counts_by_status = {row[0]: int(row[1]) for row in status_rows}

    todo_count = counts_by_status.get("Todo", 0)
    in_progress_count = counts_by_status.get("In Progress", 0)
    done_count = counts_by_status.get("Done", 0)
    total_count = todo_count + in_progress_count + done_count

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

    return TaskSummaryResponse(
        total=total_count,
        todo=todo_count,
        in_progress=in_progress_count,
        done=done_count,
        due_today=int(agg[0]),
        overdue=int(agg[1]),
    )


@router.get("", response_model=list[TaskResponse])
def list_tasks(
    status_filter: TaskStatus | None = Query(default=None, alias="status"),
    assignee_id: int | None = Query(default=None, ge=1),
    search: str | None = Query(default=None),
    overdue: bool | None = Query(default=None),
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> list[TaskResponse]:
    """List tasks with SQL-level filtering by status, assignee, keyword, and overdue flag."""
    query = db.query(Task).options(joinedload(Task.assignee))

    if status_filter is not None:
        query = query.filter(Task.status == status_filter)

    if assignee_id is not None:
        query = query.filter(Task.assignee_id == assignee_id)

    if search is not None and search.strip():
        pattern = f"%{search.strip()}%"
        query = query.filter(
            or_(
                Task.title.ilike(pattern),
                Task.description.ilike(pattern),
            )
        )

    if overdue is True:
        today = today_wib()
        query = query.filter(Task.deadline < today, Task.status != "Done")

    tasks = query.order_by(Task.deadline.asc(), Task.id.desc()).all()
    return [TaskResponse.model_validate(task) for task in tasks]


@router.get("/{task_id}", response_model=TaskResponse)
def get_task(
    task_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> TaskResponse:
    """Retrieve a single task by ID."""
    task = _get_task_or_404(db, task_id)
    return TaskResponse.model_validate(task)


@router.post("", response_model=TaskResponse, status_code=status.HTTP_201_CREATED)
def create_task(
    payload: TaskCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> TaskResponse:
    """Create a new task and record an initial 'created' entry in task_activities."""
    _validate_assignee(db, payload.assignee_id)

    task = Task(
        title=payload.title,
        description=payload.description,
        status=payload.status,
        deadline=payload.deadline,
        assignee_id=payload.assignee_id,
    )
    db.add(task)
    db.flush()

    activity = TaskActivity(
        task_id=task.id,
        actor_id=current_user.id,
        action="created",
        description=f"{current_user.name} membuat task ini",
    )
    db.add(activity)
    db.commit()

    created = _get_task_or_404(db, task.id)
    return TaskResponse.model_validate(created)


@router.put("/{task_id}", response_model=TaskResponse)
def update_task(
    task_id: int,
    payload: TaskUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> TaskResponse:
    """Update task fields and log actual changes to task_activities in one transaction."""
    task = _get_task_or_404(db, task_id)
    fields_set = payload.model_fields_set

    if "assignee_id" in fields_set:
        new_assignee = _validate_assignee(db, payload.assignee_id)
    else:
        new_assignee = task.assignee

    activities_to_add: list[TaskActivity] = []
    updated_detail_fields: list[str] = []

    if "title" in fields_set and payload.title is not None and payload.title != task.title:
        task.title = payload.title
        updated_detail_fields.append("judul")

    if "description" in fields_set and payload.description != task.description:
        task.description = payload.description
        updated_detail_fields.append("deskripsi")

    if "deadline" in fields_set and payload.deadline is not None and payload.deadline != task.deadline:
        task.deadline = payload.deadline
        updated_detail_fields.append("deadline")

    if updated_detail_fields:
        activities_to_add.append(
            TaskActivity(
                task_id=task.id,
                actor_id=current_user.id,
                action="updated",
                description=f"{current_user.name} memperbarui {', '.join(updated_detail_fields)} task",
            )
        )

    if "status" in fields_set and payload.status is not None and payload.status != task.status:
        old_status = task.status
        task.status = payload.status
        activities_to_add.append(
            TaskActivity(
                task_id=task.id,
                actor_id=current_user.id,
                action="status_changed",
                description=f"{current_user.name} mengubah status dari {old_status} menjadi {payload.status}",
            )
        )

    if "assignee_id" in fields_set and payload.assignee_id != task.assignee_id:
        old_name = task.assignee.name if task.assignee else "Belum ditugaskan"
        new_name = new_assignee.name if new_assignee else "Belum ditugaskan"
        task.assignee_id = payload.assignee_id
        activities_to_add.append(
            TaskActivity(
                task_id=task.id,
                actor_id=current_user.id,
                action="assignee_changed",
                description=f"{current_user.name} mengubah assignee dari {old_name} menjadi {new_name}",
            )
        )

    for activity in activities_to_add:
        db.add(activity)

    db.commit()
    updated = _get_task_or_404(db, task.id)
    return TaskResponse.model_validate(updated)


@router.delete("/{task_id}")
def delete_task(
    task_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> dict[str, int | str]:
    """Delete a task and cascade-delete all related task_activities."""
    task = _get_task_or_404(db, task_id)
    db.delete(task)
    db.commit()
    return {"message": "Task berhasil dihapus.", "id": task_id}


@router.get("/{task_id}/activities", response_model=list[TaskActivityResponse])
def get_task_activities(
    task_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> list[TaskActivityResponse]:
    """Return activity timeline for a task ordered newest first."""
    _get_task_or_404(db, task_id)

    rows = (
        db.query(TaskActivity)
        .options(joinedload(TaskActivity.actor))
        .filter(TaskActivity.task_id == task_id)
        .order_by(TaskActivity.created_at.desc(), TaskActivity.id.desc())
        .all()
    )

    return [
        TaskActivityResponse(
            id=row.id,
            task_id=row.task_id,
            actor_id=row.actor_id,
            actor_name=row.actor.name if row.actor else "System",
            action=row.action,
            description=row.description,
            created_at=row.created_at,
        )
        for row in rows
    ]
