"""History, user preferences, and Human Connect schemas."""

from datetime import datetime
from typing import List, Literal, Optional

from pydantic import BaseModel, Field


class HistoryItemOut(BaseModel):
    id: str
    conversation_session_id: Optional[str]
    title: str
    feature: str
    user_question: str
    ai_response: str
    confidence: float
    image_reference: Optional[str]
    created_at: datetime

    model_config = {"from_attributes": True}


class HistoryListResponse(BaseModel):
    items: List[HistoryItemOut]
    total: int


class UserPreferenceOut(BaseModel):
    preferred_language: str
    preferred_voice: str
    speaking_speed: float
    text_scale: float
    haptic_feedback: bool
    voice_first_navigation: bool
    high_contrast: bool
    reduced_motion: bool
    theme: str
    save_history: bool
    updated_at: datetime

    model_config = {"from_attributes": True}


class UserPreferenceUpdate(BaseModel):
    preferred_language: Optional[str] = Field(default=None, max_length=16)
    preferred_voice: Optional[str] = Field(default=None, max_length=64)
    speaking_speed: Optional[float] = Field(default=None, ge=0.5, le=2.0)
    text_scale: Optional[float] = Field(default=None, ge=0.85, le=1.6)
    haptic_feedback: Optional[bool] = None
    voice_first_navigation: Optional[bool] = None
    high_contrast: Optional[bool] = None
    reduced_motion: Optional[bool] = None
    theme: Optional[Literal["dark", "light", "system"]] = None
    save_history: Optional[bool] = None


class TrustedContactCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)
    relationship_label: str = Field(default="Family", min_length=1, max_length=64)
    phone: str = Field(..., min_length=5, max_length=32)
    email: Optional[str] = Field(default=None, max_length=255)
    is_emergency: bool = False


class TrustedContactOut(BaseModel):
    id: str
    name: str
    relationship_label: str
    phone: str
    email: Optional[str]
    is_emergency: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class AssistanceRequestCreate(BaseModel):
    contact_id: Optional[str] = None
    reason: str = Field(..., min_length=3, max_length=1000)
    camera_share_consented: bool = False
    location_share_consented: bool = False
    approximate_location: Optional[str] = Field(default=None, max_length=255)


class AssistanceRequestOut(BaseModel):
    id: str
    contact_id: Optional[str]
    reason: str
    camera_share_consented: bool
    location_share_consented: bool
    approximate_location: Optional[str]
    status: str
    created_at: datetime

    model_config = {"from_attributes": True}


class ConsentUpdate(BaseModel):
    consent_type: Literal["camera_sharing", "location_sharing", "history_retention"]
    granted: bool


class ConsentOut(BaseModel):
    id: str
    consent_type: str
    granted: bool
    recorded_at: datetime

    model_config = {"from_attributes": True}
