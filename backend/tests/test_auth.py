"""Authentication and session lifecycle API tests."""


def test_register_login_me_logout_flow(client):
    reg = client.post(
        "/api/v1/auth/register",
        json={
            "email": "asha@example.com",
            "password": "StrongPassword123!",
            "full_name": "Asha Verma",
            "device_name": "Pixel 8",
        },
    )
    assert reg.status_code == 201
    data = reg.json()
    assert data["user"]["email"] == "asha@example.com"
    assert data["user"]["is_guest"] is False
    token = data["access_token"]

    # Duplicate registration fails
    dup = client.post(
        "/api/v1/auth/register",
        json={
            "email": "asha@example.com",
            "password": "StrongPassword123!",
            "full_name": "Asha Verma",
        },
    )
    assert dup.status_code == 409

    # /auth/me succeeds
    me = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200
    assert me.json()["full_name"] == "Asha Verma"

    # Logout revokes current token
    out = client.post("/api/v1/auth/logout", headers={"Authorization": f"Bearer {token}"})
    assert out.status_code == 200

    me_after = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me_after.status_code == 401

    # Login issues new active token
    login = client.post(
        "/api/v1/auth/login",
        json={"email": "asha@example.com", "password": "StrongPassword123!"},
    )
    assert login.status_code == 200
    assert login.json()["access_token"] != token


def test_guest_mode_and_password_reset(client):
    guest = client.post("/api/v1/auth/guest", json={"preferred_language": "hi"})
    assert guest.status_code == 201
    assert guest.json()["user"]["is_guest"] is True

    client.post(
        "/api/v1/auth/register",
        json={"email": "reset@example.com", "password": "OldPassword1!", "full_name": "Reset User"},
    )
    forgot = client.post("/api/v1/auth/forgot-password", json={"email": "reset@example.com"})
    assert forgot.status_code == 200
    reset_token = forgot.json()["dev_reset_token"]
    assert reset_token

    reset = client.post(
        "/api/v1/auth/reset-password",
        json={
            "email": "reset@example.com",
            "reset_token": reset_token,
            "new_password": "NewPassword99!",
        },
    )
    assert reset.status_code == 200

    login_new = client.post(
        "/api/v1/auth/login",
        json={"email": "reset@example.com", "password": "NewPassword99!"},
    )
    assert login_new.status_code == 200
