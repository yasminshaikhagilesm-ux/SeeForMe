"""Authentication routes: register, login, guest mode, logout, me, forgot/reset password."""

import hashlib
import secrets
import uuid
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import enforce_rate_limit, get_current_auth, get_current_user
from app.core.config import get_settings
from app.core.security import create_access_token, hash_password, verify_password
from app.db.session import get_db
from app.models.entities import User, UserPreference, UserSession
from app.schemas.auth import (
    AuthTokenResponse,
    ForgotPasswordRequest,
    ForgotPasswordResponse,
    GuestSessionRequest,
    LoginRequest,
    RegisterRequest,
    ResetPasswordRequest,
    UserOut,
)

router = APIRouter(prefix="/auth", tags=["Authentication"], dependencies=[Depends(enforce_rate_limit)])


def _issue_session(db: Session, user: User, device_name: str = None) -> AuthTokenResponse:
    token_data = create_access_token(subject=user.id)
    session = UserSession(
        user_id=user.id,
        jti=token_data["jti"],
        device_name=device_name,
        expires_at=token_data["expires_at"],
    )
    db.add(session)
    db.commit()
    return AuthTokenResponse(
        access_token=token_data["access_token"],
        expires_at=token_data["expires_at"],
        user=UserOut.model_validate(user),
    )


@router.post("/register", response_model=AuthTokenResponse, status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, db: Session = Depends(get_db)):
    existing = db.query(User).filter(User.email == payload.email).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    user = User(
        email=payload.email,
        full_name=payload.full_name.strip(),
        hashed_password=hash_password(payload.password),
        is_guest=False,
    )
    db.add(user)
    db.flush()

    prefs = UserPreference(user_id=user.id)
    db.add(prefs)
    db.commit()
    db.refresh(user)
    return _issue_session(db, user, payload.device_name)


@router.post("/login", response_model=AuthTokenResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email).first()
    if not user or not verify_password(payload.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password.",
        )
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This account is inactive.",
        )
    return _issue_session(db, user, payload.device_name)


@router.post("/guest", response_model=AuthTokenResponse, status_code=status.HTTP_201_CREATED)
def create_guest_session(payload: GuestSessionRequest, db: Session = Depends(get_db)):
    guest_id = str(uuid.uuid4())[:12]
    user = User(
        email=f"guest-{guest_id}@guest.seeforme.local",
        full_name="Guest",
        hashed_password=hash_password(secrets.token_urlsafe(24)),
        is_guest=True,
    )
    db.add(user)
    db.flush()
    db.add(UserPreference(user_id=user.id, preferred_language=payload.preferred_language))
    db.commit()
    db.refresh(user)
    return _issue_session(db, user, payload.device_name)


@router.post("/logout")
def logout(auth=Depends(get_current_auth), db: Session = Depends(get_db)):
    _user, session = auth
    session.revoked = True
    db.commit()
    return {"message": "Signed out successfully."}


@router.get("/me", response_model=UserOut)
def get_me(user: User = Depends(get_current_user)):
    return UserOut.model_validate(user)


@router.post("/forgot-password", response_model=ForgotPasswordResponse)
def forgot_password(payload: ForgotPasswordRequest, db: Session = Depends(get_db)):
    settings = get_settings()
    user = db.query(User).filter(User.email == payload.email, User.is_guest.is_(False)).first()
    dev_token = None
    if user:
        raw_token = secrets.token_urlsafe(12)
        user.reset_token_hash = hashlib.sha256(raw_token.encode()).hexdigest()
        user.reset_token_expires_at = datetime.now(timezone.utc) + timedelta(minutes=30)
        db.commit()
        if not settings.is_production:
            dev_token = raw_token

    return ForgotPasswordResponse(
        message="If an account exists for that email, password reset instructions have been prepared.",
        dev_reset_token=dev_token,
    )


@router.post("/reset-password")
def reset_password(payload: ResetPasswordRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email, User.is_guest.is_(False)).first()
    if not user or not user.reset_token_hash or not user.reset_token_expires_at:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid or expired reset token.")

    expires = user.reset_token_expires_at
    if expires.tzinfo is None:
        expires = expires.replace(tzinfo=timezone.utc)
    if expires < datetime.now(timezone.utc):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Reset token has expired.")

    candidate_hash = hashlib.sha256(payload.reset_token.encode()).hexdigest()
    if not secrets.compare_digest(candidate_hash, user.reset_token_hash):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid reset token.")

    user.hashed_password = hash_password(payload.new_password)
    user.reset_token_hash = None
    user.reset_token_expires_at = None
    db.commit()
    return {"message": "Password updated successfully. You may now sign in."}
