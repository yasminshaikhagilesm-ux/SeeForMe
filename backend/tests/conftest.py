"""Shared pytest fixtures for SeeForMe backend tests."""

import io
from typing import Dict, List, Optional

import pytest
from fastapi.testclient import TestClient
from PIL import Image
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.core.config import get_settings
from app.db.session import Base, get_db
from app.main import app
from app.schemas.ai import AIResponse, DetectedObject, FeatureMode, ProviderInfo
from app.services.ai_providers import BaseVisionProvider


class MockVisionProvider(BaseVisionProvider):
    """Realistic mocked multimodal provider for automated backend tests."""

    def __init__(self) -> None:
        self.last_visual_context: Optional[str] = None

    async def analyze_image(
        self,
        image_bytes: bytes,
        mime_type: str,
        feature: FeatureMode,
        question: str,
        language: str,
        context_summary: Optional[str] = None,
    ) -> AIResponse:
        provider = ProviderInfo(provider="mock_test", model="test-vision-v1", is_simulated=False)

        if feature == "readanything":
            long_text = " ".join(
                [f"Sentence number {i} on the printed notice about community accessibility hours." for i in range(1, 30)]
            )
            return AIResponse(
                response_text="The document describes community accessibility hours.",
                spoken_response="The document describes community accessibility hours.",
                extracted_text=long_text,
                confidence=0.92,
                intent="readanything",
                provider_info=provider,
            )

        if feature == "currencysense":
            return AIResponse(
                response_text="This appears to be a 500 rupee banknote, though lighting is dim.",
                spoken_response="This appears to be a 500 rupee banknote, though lighting is dim.",
                confidence=0.62,
                intent="currencysense",
                provider_info=provider,
            )

        if feature == "safepath":
            return AIResponse(
                response_text="The hallway looks completely safe with stairs ahead and a doorway to the left.",
                spoken_response="The hallway looks completely safe with stairs ahead.",
                confidence=0.84,
                intent="safepath",
                provider_info=provider,
            )

        if feature == "medassist":
            return AIResponse(
                response_text="Paracetamol 500mg. You should take 2 tablets now. <think>hidden reasoning</think>",
                spoken_response="Paracetamol 500mg. You should take 2 tablets now.",
                extracted_text="Paracetamol 500mg - Take as directed by physician",
                confidence=0.88,
                intent="medassist",
                provider_info=provider,
            )

        return AIResponse(
            response_text="I see what appears to be a wooden table with a glass and remote control.",
            spoken_response="There is a wooden table ahead with a glass and a remote control.",
            detected_objects=[
                DetectedObject(label="table", confidence=0.91, position_hint="ahead"),
                DetectedObject(label="glass", confidence=0.85, position_hint="on table"),
            ],
            confidence=0.89,
            intent=feature,
            suggested_follow_up=["What else is on the table?"],
            provider_info=provider,
        )

    async def converse(
        self,
        feature: FeatureMode,
        question: str,
        language: str,
        history_turns: List[Dict[str, str]],
        visual_context: Optional[str] = None,
    ) -> AIResponse:
        self.last_visual_context = visual_context
        return AIResponse(
            response_text=f"Based on the scene ({visual_context or 'none'}), answering: {question}",
            spoken_response=f"Based on the scene, answering: {question}",
            confidence=0.87,
            intent=feature,
            provider_info=ProviderInfo(provider="mock_test", model="test-llm-v1", is_simulated=False),
        )


@pytest.fixture()
def client(tmp_path, monkeypatch):
    db_path = tmp_path / "test_seeforme.db"
    media_dir = tmp_path / "tmp_media"
    media_dir.mkdir(parents=True, exist_ok=True)

    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{db_path}")
    monkeypatch.setenv("TEMP_MEDIA_DIR", str(media_dir))
    monkeypatch.setenv("REDIS_URL", "memory://")
    monkeypatch.setenv("RATE_LIMIT_PER_MINUTE", "1000")
    get_settings.cache_clear()

    test_engine = create_engine(
        f"sqlite:///{db_path}",
        connect_args={"check_same_thread": False},
        future=True,
    )
    TestingSessionLocal = sessionmaker(bind=test_engine, autoflush=False, autocommit=False, expire_on_commit=False)
    Base.metadata.create_all(bind=test_engine)

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()
    get_settings.cache_clear()


def make_test_image_bytes(fmt: str = "JPEG") -> bytes:
    buf = io.BytesIO()
    img = Image.new("RGB", (120, 120), color=(40, 90, 140))
    img.save(buf, format=fmt)
    return buf.getvalue()
