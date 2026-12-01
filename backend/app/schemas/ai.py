"""Structured AI request and response schemas."""

from typing import List, Literal, Optional

from pydantic import BaseModel, Field

FeatureMode = Literal[
    "worldlens",
    "readanything",
    "smartshop",
    "currencysense",
    "safepath",
    "medassist",
    "general",
]


class DetectedObject(BaseModel):
    label: str = Field(..., max_length=120)
    confidence: float = Field(..., ge=0.0, le=1.0)
    position_hint: Optional[str] = Field(default=None, max_length=120)


class ProviderInfo(BaseModel):
    provider: str
    model: str
    is_simulated: bool = False


class AIResponse(BaseModel):
    """Consistent validated AI response format returned to the mobile app."""

    response_text: str
    spoken_response: str
    detected_objects: List[DetectedObject] = Field(default_factory=list)
    extracted_text: str = ""
    text_chunks: List[str] = Field(default_factory=list)
    confidence: float = Field(..., ge=0.0, le=1.0)
    intent: FeatureMode = "general"
    warnings: List[str] = Field(default_factory=list)
    requires_human_assistance: bool = False
    suggested_follow_up: List[str] = Field(default_factory=list)
    session_id: Optional[str] = None
    history_id: Optional[str] = None
    provider_info: Optional[ProviderInfo] = None


class ConversationRequest(BaseModel):
    session_id: Optional[str] = None
    message: str = Field(..., min_length=1, max_length=2000)
    feature: FeatureMode = "general"
    language: str = Field(default="en", max_length=16)


class TranscriptionResponse(BaseModel):
    text: str
    language: str
    confidence: float = Field(default=0.9, ge=0.0, le=1.0)
    provider_info: ProviderInfo


class SpeechSynthesisRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=4000)
    language: str = Field(default="en", max_length=16)
    voice: str = Field(default="default", max_length=64)
    rate: float = Field(default=1.0, ge=0.5, le=2.0)


class SpeechSynthesisResponse(BaseModel):
    text: str
    language: str
    voice: str
    rate: float
    playback_strategy: Literal["client_tts", "audio_base64"] = "client_tts"
    audio_base64: Optional[str] = None
    mime_type: Optional[str] = None
    provider_info: ProviderInfo
