from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict

ActivityAction = Literal["created", "updated", "status_changed", "assignee_changed"]


class TaskActivityResponse(BaseModel):
    """Single activity log entry for a task."""

    id: int
    task_id: int
    actor_id: int
    actor_name: str
    action: str
    description: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)
