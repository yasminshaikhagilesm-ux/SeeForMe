"""AI REST endpoints and real-time WebSocket assistant route."""

from typing import Optional

from fastapi import (
    APIRouter,
    Depends,
    File,
    Form,
    HTTPException,
    UploadFile,
    WebSocket,
    WebSocketDisconnect,
    status,
)
from sqlalchemy.orm import Session

from app.api.deps import enforce_rate_limit, get_current_user
from app.core.security import decode_access_token
from app.db.session import get_db
from app.models.entities import User, UserSession
from app.schemas.ai import (
    AIResponse,
    ConversationRequest,
    FeatureMode,
    SpeechSynthesisRequest,
    SpeechSynthesisResponse,
    TranscriptionResponse,
)
from app.services.ai_providers import ProviderExecutionError, ProviderNotConfiguredError
from app.services.media_service import validate_and_sanitize_image, validate_audio_upload
from app.services.orchestrator import AIOrchestrator, get_orchestrator

router = APIRouter(tags=["AI Assistance"])


async def _run_image_pipeline(
    endpoint: str,
    file: UploadFile,
    question: str,
    feature: FeatureMode,
    language: str,
    session_id: Optional[str],
    user: User,
    db: Session,
    orchestrator: AIOrchestrator,
) -> AIResponse:
    validated_image = await validate_and_sanitize_image(file)
    try:
        return await orchestrator.process_image(
            db=db,
            user=user,
            image_bytes=validated_image.data,
            mime_type=validated_image.mime_type,
            temp_token=validated_image.token,
            feature=feature,
            question=question,
            language=language,
            session_id=session_id,
            endpoint=endpoint,
        )
    except ProviderNotConfiguredError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc))
    except ProviderExecutionError as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc))


@router.post(
    "/ai/analyze-image",
    response_model=AIResponse,
    dependencies=[Depends(enforce_rate_limit)],
)
async def analyze_image(
    file: UploadFile = File(...),
    question: str = Form(default="Describe what is in front of me carefully."),
    feature: FeatureMode = Form(default="worldlens"),
    language: str = Form(default="en"),
    session_id: Optional[str] = Form(default=None),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    orchestrator: AIOrchestrator = Depends(get_orchestrator),
):
    return await _run_image_pipeline(
        "/ai/analyze-image", file, question, feature, language, session_id, user, db, orchestrator
    )


@router.post(
    "/ai/read-text",
    response_model=AIResponse,
    dependencies=[Depends(enforce_rate_limit)],
)
async def read_text(
    file: UploadFile = File(...),
    question: str = Form(default="Read all visible text clearly and summarize key details."),
    language: str = Form(default="en"),
    session_id: Optional[str] = Form(default=None),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    orchestrator: AIOrchestrator = Depends(get_orchestrator),
):
    return await _run_image_pipeline(
        "/ai/read-text", file, question, "readanything", language, session_id, user, db, orchestrator
    )


@router.post(
    "/ai/identify-object",
    response_model=AIResponse,
    dependencies=[Depends(enforce_rate_limit)],
)
async def identify_object(
    file: UploadFile = File(...),
    question: str = Form(default="Identify visible products, labels, prices, and expiry dates."),
    feature: FeatureMode = Form(default="smartshop"),
    language: str = Form(default="en"),
    session_id: Optional[str] = Form(default=None),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    orchestrator: AIOrchestrator = Depends(get_orchestrator),
):
    return await _run_image_pipeline(
        "/ai/identify-object", file, question, feature, language, session_id, user, db, orchestrator
    )


@router.post(
    "/ai/recognize-currency",
    response_model=AIResponse,
    dependencies=[Depends(enforce_rate_limit)],
)
async def recognize_currency(
    file: UploadFile = File(...),
    question: str = Form(default="Identify the currency and denomination of this banknote."),
    language: str = Form(default="en"),
    session_id: Optional[str] = Form(default=None),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    orchestrator: AIOrchestrator = Depends(get_orchestrator),
):
    return await _run_image_pipeline(
        "/ai/recognize-currency",
        file,
        question,
        "currencysense",
        language,
        session_id,
        user,
        db,
        orchestrator,
    )


@router.post(
    "/ai/conversation",
    response_model=AIResponse,
    dependencies=[Depends(enforce_rate_limit)],
)
async def conversation(
    payload: ConversationRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    orchestrator: AIOrchestrator = Depends(get_orchestrator),
):
    try:
        return await orchestrator.converse(
            db=db,
            user=user,
            message=payload.message,
            feature=payload.feature,
            language=payload.language,
            session_id=payload.session_id,
        )
    except ProviderNotConfiguredError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc))
    except ProviderExecutionError as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc))


@router.post(
    "/ai/transcribe-audio",
    response_model=TranscriptionResponse,
    dependencies=[Depends(enforce_rate_limit)],
)
async def transcribe_audio(
    file: UploadFile = File(...),
    language: str = Form(default="en"),
    _user: User = Depends(get_current_user),
    orchestrator: AIOrchestrator = Depends(get_orchestrator),
):
    raw, filename, content_type = await validate_audio_upload(file)
    try:
        return await orchestrator.transcribe_audio(
            audio_bytes=raw,
            filename=filename,
            content_type=content_type,
            language=language,
        )
    except ProviderNotConfiguredError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc))
    except ProviderExecutionError as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc))


@router.post("/ai/synthesize-speech", response_model=SpeechSynthesisResponse)
async def synthesize_speech(
    payload: SpeechSynthesisRequest,
    _user: User = Depends(get_current_user),
    orchestrator: AIOrchestrator = Depends(get_orchestrator),
):
    return await orchestrator.synthesize_speech(
        text=payload.text,
        language=payload.language,
        voice=payload.voice,
        rate=payload.rate,
    )


@router.websocket("/ws/assistant")
async def assistant_websocket(
    websocket: WebSocket,
    db: Session = Depends(get_db),
    orchestrator: AIOrchestrator = Depends(get_orchestrator),
):
    """Real-time authenticated conversational channel for follow-up questions."""
    token = websocket.query_params.get("token", "")
    payload = decode_access_token(token) if token else None
    if not payload or "sub" not in payload or "jti" not in payload:
        await websocket.close(code=4401)
        return

    try:
        session = (
            db.query(UserSession)
            .filter(
                UserSession.jti == payload["jti"],
                UserSession.user_id == payload["sub"],
                UserSession.revoked.is_(False),
            )
            .first()
        )
        user = db.query(User).filter(User.id == payload["sub"], User.is_active.is_(True)).first()
        if not session or not user:
            await websocket.close(code=4401)
            return

        await websocket.accept()

        while True:
            data = await websocket.receive_json()
            message = str(data.get("message") or "").strip()
            if not message:
                await websocket.send_json({"error": "Message cannot be empty."})
                continue
            feature = str(data.get("feature") or "general")
            language = str(data.get("language") or "en")
            session_id = data.get("session_id")
            try:
                resp = await orchestrator.converse(
                    db=db,
                    user=user,
                    message=message,
                    feature=feature,  # type: ignore[arg-type]
                    language=language,
                    session_id=session_id,
                )
                await websocket.send_json(resp.model_dump())
            except Exception as exc:
                await websocket.send_json({"error": str(exc)})
    except WebSocketDisconnect:
        return
