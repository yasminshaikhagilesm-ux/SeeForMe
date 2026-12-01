"""User preferences and accessibility settings routes."""

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models.entities import User, UserPreference
from app.schemas.domain import UserPreferenceOut, UserPreferenceUpdate

router = APIRouter(prefix="/preferences", tags=["Preferences"])


def _get_or_create_prefs(db: Session, user_id: str) -> UserPreference:
    prefs = db.query(UserPreference).filter(UserPreference.user_id == user_id).first()
    if not prefs:
        prefs = UserPreference(user_id=user_id)
        db.add(prefs)
        db.commit()
        db.refresh(prefs)
    return prefs


@router.get("", response_model=UserPreferenceOut)
def get_preferences(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    prefs = _get_or_create_prefs(db, user.id)
    return UserPreferenceOut.model_validate(prefs)


@router.patch("", response_model=UserPreferenceOut)
def update_preferences(
    patch: UserPreferenceUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    prefs = _get_or_create_prefs(db, user.id)
    updates = patch.model_dump(exclude_unset=True)
    for field, value in updates.items():
        setattr(prefs, field, value)
    db.commit()
    db.refresh(prefs)
    return UserPreferenceOut.model_validate(prefs)
