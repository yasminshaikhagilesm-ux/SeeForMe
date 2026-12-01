"""Assistance history routes."""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models.entities import AssistanceHistory, User
from app.schemas.domain import HistoryItemOut, HistoryListResponse

router = APIRouter(prefix="/history", tags=["History"])


@router.get("", response_model=HistoryListResponse)
def list_history(
    limit: int = 50,
    offset: int = 0,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    safe_limit = min(100, max(1, limit))
    safe_offset = max(0, offset)
    query = db.query(AssistanceHistory).filter(AssistanceHistory.user_id == user.id)
    total = query.count()
    items = (
        query.order_by(AssistanceHistory.created_at.desc())
        .offset(safe_offset)
        .limit(safe_limit)
        .all()
    )
    return HistoryListResponse(
        items=[HistoryItemOut.model_validate(item) for item in items],
        total=total,
    )


@router.get("/{history_id}", response_model=HistoryItemOut)
def get_history_item(
    history_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    item = (
        db.query(AssistanceHistory)
        .filter(AssistanceHistory.id == history_id, AssistanceHistory.user_id == user.id)
        .first()
    )
    if not item:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="History item not found.")
    return HistoryItemOut.model_validate(item)


@router.delete("/{history_id}")
def delete_history_item(
    history_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    item = (
        db.query(AssistanceHistory)
        .filter(AssistanceHistory.id == history_id, AssistanceHistory.user_id == user.id)
        .first()
    )
    if not item:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="History item not found.")
    db.delete(item)
    db.commit()
    return {"message": "History item deleted."}


@router.delete("")
def clear_history(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    deleted = (
        db.query(AssistanceHistory)
        .filter(AssistanceHistory.user_id == user.id)
        .delete(synchronize_session=False)
    )
    db.commit()
    return {"message": f"Deleted {deleted} history items."}
