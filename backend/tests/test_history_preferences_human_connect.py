"""History, preferences, and Human Connect API tests."""

from tests.conftest import MockVisionProvider, make_test_image_bytes

from app.services import orchestrator as orch_module


def _auth_header(client):
    res = client.post(
        "/api/v1/auth/register",
        json={"email": "prefs@example.com", "password": "Password123!", "full_name": "Prefs User"},
    )
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


def test_history_preferences_and_human_connect(client, monkeypatch):
    monkeypatch.setattr(orch_module, "resolve_vision_provider", lambda: MockVisionProvider())
    headers = _auth_header(client)

    # Update preferences
    pref_res = client.patch(
        "/api/v1/preferences",
        headers=headers,
        json={"preferred_language": "hi", "speaking_speed": 1.25, "high_contrast": True},
    )
    assert pref_res.status_code == 200
    assert pref_res.json()["preferred_language"] == "hi"
    assert pref_res.json()["high_contrast"] is True

    # Create history entry via AI call
    img = make_test_image_bytes("JPEG")
    client.post(
        "/api/v1/ai/analyze-image",
        headers=headers,
        files={"file": ("scene.jpg", img, "image/jpeg")},
    )
    hist = client.get("/api/v1/history", headers=headers)
    assert hist.status_code == 200
    assert hist.json()["total"] == 1
    item_id = hist.json()["items"][0]["id"]

    # Delete single item
    del_one = client.delete(f"/api/v1/history/{item_id}", headers=headers)
    assert del_one.status_code == 200
    assert client.get("/api/v1/history", headers=headers).json()["total"] == 0

    # Trusted contact + Human Connect consent enforcement
    contact = client.post(
        "/api/v1/trusted-contacts",
        headers=headers,
        json={"name": "Rohan", "relationship_label": "Brother", "phone": "+919876543210", "is_emergency": True},
    )
    assert contact.status_code == 201
    contact_id = contact.json()["id"]

    # Without location consent, approximate_location must NOT be stored
    req_no_loc = client.post(
        "/api/v1/assistance/request",
        headers=headers,
        json={
            "contact_id": contact_id,
            "reason": "Need help reading bus number",
            "camera_share_consented": False,
            "location_share_consented": False,
            "approximate_location": "28.6139, 77.2090",
        },
    )
    assert req_no_loc.status_code == 201
    assert req_no_loc.json()["approximate_location"] is None

    # With location consent, location is recorded
    req_with_loc = client.post(
        "/api/v1/assistance/request",
        headers=headers,
        json={
            "contact_id": contact_id,
            "reason": "Need help finding entrance",
            "camera_share_consented": True,
            "location_share_consented": True,
            "approximate_location": "28.6139, 77.2090",
        },
    )
    assert req_with_loc.status_code == 201
    assert req_with_loc.json()["approximate_location"] == "28.6139, 77.2090"
