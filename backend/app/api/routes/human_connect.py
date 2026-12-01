"""Human Connect routes: trusted contacts, assistance requests, and consent tracking."""

from typing import List

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models.entities import HumanAssistanceRequest, TrustedContact, User, UserConsent
from app.schemas.domain import (
    AssistanceRequestCreate,
    AssistanceRequestOut,
    ConsentOut,
    ConsentUpdate,
    TrustedContactCreate,
    TrustedContactOut,
)

router = APIRouter(tags=["Human Connect"])


@router.get("/trusted-contacts", response_model=List[TrustedContactOut])
def list_trusted_contacts(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    contacts = (
        db.query(TrustedContact)
        .filter(TrustedContact.user_id == user.id)
        .order_by(TrustedContact.is_emergency.desc(), TrustedContact.created_at.asc())
        .all()
    )
    return [TrustedContactOut.model_validate(c) for c in contacts]


@router.post("/trusted-contacts", response_model=TrustedContactOut, status_code=status.HTTP_201_CREATED)
def create_trusted_contact(
    payload: TrustedContactCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    contact = TrustedContact(
        user_id=user.id,
        name=payload.name.strip(),
        relationship_label=payload.relationship_label.strip(),
        phone=payload.phone.strip(),
        email=payload.email.strip() if payload.email else None,
        is_emergency=payload.is_emergency,
    )
    db.add(contact)
    db.commit()
    db.refresh(contact)
    return TrustedContactOut.model_validate(contact)


@router.delete("/trusted-contacts/{contact_id}")
def delete_trusted_contact(
    contact_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    contact = (
        db.query(TrustedContact)
        .filter(TrustedContact.id == contact_id, TrustedContact.user_id == user.id)
        .first()
    )
    if not contact:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Trusted contact not found.")
    db.delete(contact)
    db.commit()
    return {"message": "Trusted contact removed."}


@router.post("/assistance/request", response_model=AssistanceRequestOut, status_code=status.HTTP_201_CREATED)
def request_human_assistance(
    payload: AssistanceRequestCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.contact_id:
        contact = (
            db.query(TrustedContact)
            .filter(TrustedContact.id == payload.contact_id, TrustedContact.user_id == user.id)
            .first()
        )
        if not contact:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Selected trusted contact was not found.",
            )

    safe_location = payload.approximate_location if payload.location_share_consented else None
    req = HumanAssistanceRequest(
        user_id=user.id,
        contact_id=payload.contact_id,
        reason=payload.reason.strip(),
        camera_share_consented=payload.camera_share_consented,
        location_share_consented=payload.location_share_consented,
        approximate_location=safe_location,
        status="dispatched",
    )
    db.add(req)
    db.commit()
    db.refresh(req)
    return AssistanceRequestOut.model_validate(req)


@router.post("/consents", response_model=ConsentOut, status_code=status.HTTP_201_CREATED)
def record_consent(
    payload: ConsentUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    consent = UserConsent(
        user_id=user.id,
        consent_type=payload.consent_type,
        granted=payload.granted,
    )
    db.add(consent)
    db.commit()
    db.refresh(consent)
    return ConsentOut.model_validate(consent)
