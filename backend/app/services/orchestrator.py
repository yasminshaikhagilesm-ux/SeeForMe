"""AI Orchestrator coordinating Vision, OCR, Conversation, STT, TTS, and Safety services."""

import time
from typing import Dict, List, Optional

from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models.entities import (
    AssistanceHistory,
    ConversationMessage,
    ConversationSession,
    UsageRecord,
    User,
    UserPreference,
)
from app.schemas.ai import (
    AIResponse,
    FeatureMode,
    ProviderInfo,
    SpeechSynthesisResponse,
    TranscriptionResponse,
)
from app.services.ai_providers import (
    GeminiFreeProvider,
    GroqFreeSTTClient,
    OcrSpaceFreeClient,
    ProviderNotConfiguredError,
    resolve_vision_provider,
)
from app.services.safety_service import SafetyService

FEATURE_TITLES: Dict[FeatureMode, str] = {
    "worldlens": "WorldLens Scene Description",
    "readanything": "ReadAnything Document Scan",
    "smartshop": "SmartShop Product Check",
    "currencysense": "CurrencySense Note Check",
    "safepath": "SafePath Environment Check",
    "medassist": "MedAssist Label Reading",
    "general": "Visual Assistance Session",
}


def chunk_document_text(text: str, max_chars: int = 600) -> List[str]:
    """Split long extracted documents into natural spoken chunks."""
    cleaned = " ".join(text.split())
    if not cleaned:
        return []
    if len(cleaned) <= max_chars:
        return [cleaned]
    chunks: List[str] = []
    remaining = cleaned
    while remaining:
        if len(remaining) <= max_chars:
            chunks.append(remaining)
            break
        split_at = remaining.rfind(". ", 0, max_chars)
        if split_at == -1:
            split_at = remaining.rfind(" ", 0, max_chars)
        if split_at <= 0:
            split_at = max_chars
        else:
            split_at += 1
        chunks.append(remaining[:split_at].strip())
        remaining = remaining[split_at:].strip()
    return chunks


class AIOrchestrator:
    """Modular orchestrator bridging provider-independent AI services with session memory & safety."""

    def __init__(self) -> None:
        self.safety = SafetyService()

    def _get_or_create_session(
        self,
        db: Session,
        user: User,
        feature: FeatureMode,
        session_id: Optional[str],
    ) -> ConversationSession:
        if session_id:
            existing = (
                db.query(ConversationSession)
                .filter(
                    ConversationSession.id == session_id,
                    ConversationSession.user_id == user.id,
                )
                .first()
            )
            if existing:
                return existing

        created = ConversationSession(
            user_id=user.id,
            feature=feature,
            title=FEATURE_TITLES.get(feature, "Visual Assistance Session"),
        )
        db.add(created)
        db.flush()
        return created

    def _should_save_history(self, db: Session, user: User) -> bool:
        pref = db.query(UserPreference).filter(UserPreference.user_id == user.id).first()
        return pref.save_history if pref else True

    def _record_usage(
        self,
        db: Session,
        user_id: Optional[str],
        endpoint: str,
        feature: str,
        provider: str,
        started: float,
        success: bool,
    ) -> None:
        latency_ms = int((time.monotonic() - started) * 1000)
        db.add(
            UsageRecord(
                user_id=user_id,
                endpoint=endpoint,
                feature=feature,
                provider=provider,
                latency_ms=latency_ms,
                success=success,
            )
        )
        db.commit()

    async def process_image(
        self,
        db: Session,
        user: User,
        image_bytes: bytes,
        mime_type: str,
        temp_token: str,
        feature: FeatureMode,
        question: str,
        language: str,
        session_id: Optional[str] = None,
        endpoint: str = "/ai/analyze-image",
    ) -> AIResponse:
        started = time.monotonic()
        provider = resolve_vision_provider()
        conv_session = self._get_or_create_session(db, user, feature, session_id)

        try:
            raw_response = await provider.analyze_image(
                image_bytes=image_bytes,
                mime_type=mime_type,
                feature=feature,
                question=question,
                language=language,
                context_summary=conv_session.visual_context_summary,
            )

            # Optional OCR.space enrichment for ReadAnything when key is configured & text is sparse
            settings = get_settings()
            if feature == "readanything" and not raw_response.extracted_text and settings.OCR_SPACE_API_KEY:
                ocr_text = await OcrSpaceFreeClient(settings.OCR_SPACE_API_KEY).extract_text(image_bytes)
                if ocr_text:
                    raw_response = raw_response.model_copy(update={"extracted_text": ocr_text})

            validated = self.safety.validate(raw_response, language=language)
            chunks = chunk_document_text(validated.extracted_text) if feature == "readanything" else []
            validated = validated.model_copy(
                update={"session_id": conv_session.id, "text_chunks": chunks}
            )

            # Update session visual memory (never storing raw image bytes in DB)
            conv_session.visual_context_summary = validated.response_text[:1500]
            if validated.extracted_text:
                conv_session.extracted_text_cache = validated.extracted_text[:4000]
            conv_session.temp_image_token = temp_token

            db.add(ConversationMessage(session_id=conv_session.id, role="user", content=question))
            db.add(
                ConversationMessage(
                    session_id=conv_session.id,
                    role="assistant",
                    content=validated.response_text,
                    structured_payload=validated.model_dump(),
                )
            )

            history_id: Optional[str] = None
            if self._should_save_history(db, user):
                hist = AssistanceHistory(
                    user_id=user.id,
                    conversation_session_id=conv_session.id,
                    title=FEATURE_TITLES.get(feature, "Visual Assistance"),
                    feature=feature,
                    user_question=question,
                    ai_response=validated.response_text,
                    confidence=validated.confidence,
                    image_reference="ephemeral-purged-on-ttl",
                )
                db.add(hist)
                db.flush()
                history_id = hist.id

            validated = validated.model_copy(update={"history_id": history_id})
            provider_name = validated.provider_info.provider if validated.provider_info else "unknown"
            self._record_usage(db, user.id, endpoint, feature, provider_name, started, True)
            return validated
        except Exception:
            self._record_usage(db, user.id, endpoint, feature, "error", started, False)
            raise

    async def converse(
        self,
        db: Session,
        user: User,
        message: str,
        feature: FeatureMode,
        language: str,
        session_id: Optional[str] = None,
    ) -> AIResponse:
        started = time.monotonic()
        provider = resolve_vision_provider()
        conv_session = self._get_or_create_session(db, user, feature, session_id)

        prior_turns: List[Dict[str, str]] = [
            {"role": m.role, "content": m.content}
            for m in (
                db.query(ConversationMessage)
                .filter(ConversationMessage.session_id == conv_session.id)
                .order_by(ConversationMessage.created_at.asc())
                .all()
            )
        ]

        visual_ctx = conv_session.visual_context_summary or ""
        if conv_session.extracted_text_cache:
            visual_ctx = f"{visual_ctx}\nExtracted document text: {conv_session.extracted_text_cache}".strip()

        try:
            raw_response = await provider.converse(
                feature=feature,
                question=message,
                language=language,
                history_turns=prior_turns,
                visual_context=visual_ctx or None,
            )
            validated = self.safety.validate(raw_response, language=language)
            chunks = chunk_document_text(validated.extracted_text) if feature == "readanything" else []
            validated = validated.model_copy(
                update={"session_id": conv_session.id, "text_chunks": chunks}
            )

            db.add(ConversationMessage(session_id=conv_session.id, role="user", content=message))
            db.add(
                ConversationMessage(
                    session_id=conv_session.id,
                    role="assistant",
                    content=validated.response_text,
                    structured_payload=validated.model_dump(),
                )
            )

            history_id: Optional[str] = None
            if self._should_save_history(db, user):
                hist = AssistanceHistory(
                    user_id=user.id,
                    conversation_session_id=conv_session.id,
                    title=FEATURE_TITLES.get(feature, "Conversation"),
                    feature=feature,
                    user_question=message,
                    ai_response=validated.response_text,
                    confidence=validated.confidence,
                    image_reference=None,
                )
                db.add(hist)
                db.flush()
                history_id = hist.id

            validated = validated.model_copy(update={"history_id": history_id})
            provider_name = validated.provider_info.provider if validated.provider_info else "unknown"
            self._record_usage(db, user.id, "/ai/conversation", feature, provider_name, started, True)
            return validated
        except Exception:
            self._record_usage(db, user.id, "/ai/conversation", feature, "error", started, False)
            raise

    async def transcribe_audio(
        self,
        audio_bytes: bytes,
        filename: str,
        content_type: str,
        language: str,
    ) -> TranscriptionResponse:
        settings = get_settings()
        if settings.GROQ_API_KEY:
            return await GroqFreeSTTClient(settings.GROQ_API_KEY, settings.GROQ_STT_MODEL).transcribe(
                audio_bytes=audio_bytes,
                filename=filename,
                language=language,
            )
        if settings.GEMINI_API_KEY:
            return await GeminiFreeProvider(settings.GEMINI_API_KEY, settings.GEMINI_MODEL).transcribe_audio(
                audio_bytes=audio_bytes,
                mime_type=content_type,
                language=language,
            )
        if settings.DEV_SIMULATED_AI and not settings.is_production:
            return TranscriptionResponse(
                text="",
                language=language,
                confidence=0.0,
                provider_info=ProviderInfo(
                    provider="dev_simulated",
                    model="stt-unconfigured",
                    is_simulated=True,
                ),
            )
        raise ProviderNotConfiguredError(
            "Speech-to-text requires GROQ_API_KEY or GEMINI_API_KEY configured on the server."
        )

    async def synthesize_speech(
        self,
        text: str,
        language: str,
        voice: str,
        rate: float,
    ) -> SpeechSynthesisResponse:
        # Mobile uses zero-latency native Expo Speech (client_tts) by default;
        # cloud audio synthesis providers can be plugged in here seamlessly.
        return SpeechSynthesisResponse(
            text=text,
            language=language,
            voice=voice,
            rate=rate,
            playback_strategy="client_tts",
            audio_base64=None,
            mime_type=None,
            provider_info=ProviderInfo(
                provider="on_device_speech",
                model="expo-speech",
                is_simulated=False,
            ),
        )


def get_orchestrator() -> AIOrchestrator:
    return AIOrchestrator()
