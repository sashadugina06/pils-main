from __future__ import annotations

from fastapi.testclient import TestClient

from tests.conftest import register_user


def test_register_success(client: TestClient) -> None:
    email = "first@test.lab"
    r = client.post("/api/register", json={"email": email, "password": "p"})
    assert r.status_code == 200
    data = r.json()
    assert data["user"]["email"] == email
    assert data["user"]["role"] == "admin"
    assert data.get("accessToken")
    assert data.get("refreshToken")


def test_login_success(client: TestClient) -> None:
    reg = register_user(client, password="samepwd")
    email = reg["_email"]
    client.post("/api/register", json={"email": "other@test.lab", "password": "x"})
    r = client.post("/api/login", json={"email": email, "password": "samepwd"})
    assert r.status_code == 200
    body = r.json()
    assert body["user"]["email"] == email
    assert body.get("accessToken")


def test_login_wrong_password(client: TestClient) -> None:
    reg = register_user(client, password="right")
    email = reg["_email"]
    r = client.post("/api/login", json={"email": email, "password": "wrong"})
    assert r.status_code == 401


def test_refresh_returns_new_tokens(client: TestClient) -> None:
    reg = register_user(client)
    old_access = reg["accessToken"]
    old_refresh = reg["refreshToken"]
    r = client.post("/api/auth/refresh", json={"refreshToken": old_refresh})
    assert r.status_code == 200
    data = r.json()
    assert data.get("accessToken")
    assert data.get("refreshToken")
    assert data["accessToken"] != old_access or data["refreshToken"] != old_refresh


def test_logout_revokes_refresh_token(client: TestClient) -> None:
    reg = register_user(client)
    refresh = reg["refreshToken"]
    lo = client.post("/api/auth/logout", json={"refreshToken": refresh})
    assert lo.status_code == 204
    again = client.post("/api/auth/refresh", json={"refreshToken": refresh})
    assert again.status_code == 401
