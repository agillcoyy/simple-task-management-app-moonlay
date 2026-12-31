from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr


class UserOut(BaseModel):
    """Public user representation (never exposes password_hash)."""

    id: int
    name: str
    email: EmailStr
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class UserSummary(BaseModel):
    """Compact user object embedded inside task responses."""

    id: int
    name: str
    email: EmailStr

    model_config = ConfigDict(from_attributes=True)
