from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.user import User
from app.schemas.user import UserOut

router = APIRouter(prefix="/users", tags=["Users"])


@router.get("", response_model=list[UserOut])
def list_users(
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> list[UserOut]:
    """Return all users for assignee dropdowns (protected, without password_hash)."""
    users = db.query(User).order_by(User.name.asc(), User.id.asc()).all()
    return [UserOut.model_validate(user) for user in users]
