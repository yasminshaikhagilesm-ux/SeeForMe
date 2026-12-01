"""AI orchestrator, safety guardrails, upload validation, and WebSocket tests."""

from tests.conftest import MockVisionProvider, make_test_image_bytes

from app.core.config import get_settings
from app.services import orchestrator as orch_module


def _auth_header(client):
    res = client.post(
        "/api/v1/auth/register",
        json={"email": "aiuser@example.com", "password": "Password123!", "full_name": "AI User"},
    )
    token = res.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}, token


def test_worldlens_and_followup_memory(client, monkeypatch):
    mock_provider = MockVisionProvider()
    monkeypatch.setattr(orch_module, "resolve_vision_provider", lambda: mock_provider)
    headers, _ = _auth_header(client)

    img = make_test_image_bytes("JPEG")
    res = client.post(
        "/api/v1/ai/analyze-image",
        headers=headers,
        files={"file": ("scene.jpg", img, "image/jpeg")},
        data={"question": "Describe what is in front of me.", "feature": "worldlens", "language": "en"},
    )
    assert res.status_code == 200
    body = res.json()
    assert body["intent"] == "worldlens"
    assert len(body["detected_objects"]) == 2
    session_id = body["session_id"]
    assert session_id

    # Follow-up question retains visual context
    followup = client.post(
        "/api/v1/ai/conversation",
        headers=headers,
        json={"session_id": session_id, "message": "What is on the table?", "feature": "worldlens"},
    )
    assert followup.status_code == 200
    assert "wooden table" in (mock_provider.last_visual_context or "")


def test_readanything_chunking_and_safety_guardrails(client, monkeypatch):
    mock_provider = MockVisionProvider()
    monkeypatch.setattr(orch_module, "resolve_vision_provider", lambda: mock_provider)
    headers, _ = _auth_header(client)
    img = make_test_image_bytes("PNG")

    # ReadAnything chunks long extracted text
    read_res = client.post(
        "/api/v1/ai/read-text",
        headers=headers,
        files={"file": ("doc.png", img, "image/png")},
        data={"question": "Read this document."},
    )
    assert read_res.status_code == 200
    assert len(read_res.json()["text_chunks"]) > 1

    # CurrencySense attaches low-confidence warning when confidence < 0.75
    curr_res = client.post(
        "/api/v1/ai/recognize-currency",
        headers=headers,
        files={"file": ("note.jpg", img, "image/png")},
    )
    assert curr_res.status_code == 200
    assert any("confidence is limited" in w.lower() for w in curr_res.json()["warnings"])

    # SafePath strips absolute safety claims and appends mobility-aid disclaimer
    safe_res = client.post(
        "/api/v1/ai/analyze-image",
        headers=headers,
        files={"file": ("path.jpg", img, "image/png")},
        data={"feature": "safepath"},
    )
    assert safe_res.status_code == 200
    safe_body = safe_res.json()
    assert "completely safe" not in safe_body["response_text"].lower()
    assert any("white cane" in w.lower() for w in safe_body["warnings"])

    # MedAssist strips chain-of-thought and prescriptive phrases, adds disclaimer
    med_res = client.post(
        "/api/v1/ai/analyze-image",
        headers=headers,
        files={"file": ("med.jpg", img, "image/png")},
        data={"feature": "medassist"},
    )
    assert med_res.status_code == 200
    med_body = med_res.json()
    assert "<think>" not in med_body["response_text"]
    assert "you should take" not in med_body["response_text"].lower()
    assert any("pharmacist" in w.lower() for w in med_body["warnings"])


def test_upload_validation_and_unconfigured_production_503(client, monkeypatch):
    headers, _ = _auth_header(client)

    # Corrupted image rejected
    bad = client.post(
        "/api/v1/ai/analyze-image",
        headers=headers,
        files={"file": ("bad.jpg", b"not-an-image", "image/jpeg")},
    )
    assert bad.status_code == 400

    # Production without API keys returns explicit 503 (never fabricated answers)
    monkeypatch.setenv("APP_ENV", "production")
    monkeypatch.setenv("DEV_SIMULATED_AI", "false")
    monkeypatch.setenv("GEMINI_API_KEY", "")
    monkeypatch.setenv("OPENROUTER_API_KEY", "")
    get_settings.cache_clear()

    img = make_test_image_bytes("JPEG")
    unconf = client.post(
        "/api/v1/ai/analyze-image",
        headers=headers,
        files={"file": ("scene.jpg", img, "image/jpeg")},
    )
    assert unconf.status_code == 503
    get_settings.cache_clear()


def test_websocket_assistant(client, monkeypatch):
    mock_provider = MockVisionProvider()
    monkeypatch.setattr(orch_module, "resolve_vision_provider", lambda: mock_provider)
    _headers, token = _auth_header(client)

    with client.websocket_connect(f"/api/v1/ws/assistant?token={token}") as ws:
        ws.send_json({"message": "What is ahead of me?", "feature": "worldlens", "language": "en"})
        reply = ws.receive_json()
        assert "response_text" in reply
        assert reply["intent"] == "worldlens"
