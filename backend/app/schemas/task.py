from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.schemas.user import UserSummary

TaskStatus = Literal["Todo", "In Progress", "Done"]


class TaskBase(BaseModel):
    title: str = Field(..., min_length=1, max_length=200)
    description: str | None = Field(default=None, max_length=5000)
    status: TaskStatus = "Todo"
    deadline: date
    assignee_id: int | None = None

    @field_validator("title")
    @classmethod
    def title_must_not_be_blank(cls, value: str) -> str:
        stripped = value.strip()
        if not stripped:
            raise ValueError("Judul task tidak boleh kosong.")
        return stripped


class TaskCreate(TaskBase):
    """Payload for POST /tasks."""

    pass


class TaskUpdate(BaseModel):
    """Payload for PUT /tasks/{id}."""

    title: str | None = Field(default=None, min_length=1, max_length=200)
    description: str | None = Field(default=None, max_length=5000)
    status: TaskStatus | None = None
    deadline: date | None = None
    assignee_id: int | None = None

    @field_validator("title")
    @classmethod
    def title_must_not_be_blank(cls, value: str | None) -> str | None:
        if value is None:
            return None
        stripped = value.strip()
        if not stripped:
            raise ValueError("Judul task tidak boleh kosong.")
        return stripped


class TaskResponse(BaseModel):
    """Full task representation returned by task endpoints."""

    id: int
    title: str
    description: str | None
    status: TaskStatus
    deadline: date
    assignee_id: int | None
    assignee: UserSummary | None
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class TaskSummaryResponse(BaseModel):
    """SQL-aggregated task counts returned by GET /tasks/summary."""

    total: int
    todo: int
    in_progress: int
    done: int
    due_today: int
    overdue: int
