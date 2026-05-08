from __future__ import annotations

from fastapi.testclient import TestClient

from tests.conftest import register_user


def test_reminders_without_token_returns_401(client: TestClient) -> None:
    r = client.get("/api/reminders")
    assert r.status_code == 401


def test_create_reminder_returns_201(client: TestClient, auth_headers: dict[str, str]) -> None:
    r = client.post(
        "/api/reminders",
        headers=auth_headers,
        json={
            "name": "Аспирин",
            "date": "2030-01-01",
            "periodicity": "daily",
            "time": "09:00",
        },
    )
    assert r.status_code == 201
    body = r.json()
    assert body["name"] == "Аспирин"


def test_list_reminders_returns_created(client: TestClient, auth_headers: dict[str, str]) -> None:
    client.post(
        "/api/reminders",
        headers=auth_headers,
        json={"name": "Med-A", "date": "2030-02-01", "periodicity": "daily", "time": "10:00"},
    )
    client.post(
        "/api/reminders",
        headers=auth_headers,
        json={"name": "Med-B", "date": "2030-02-02", "periodicity": "daily", "time": "11:00"},
    )
    r = client.get("/api/reminders", headers=auth_headers)
    assert r.status_code == 200
    names = {x["name"] for x in r.json()}
    assert "Med-A" in names and "Med-B" in names


def test_delete_reminder_owner(client: TestClient, auth_headers: dict[str, str]) -> None:
    rid = client.post(
        "/api/reminders",
        headers=auth_headers,
        json={"name": "Temp", "date": "2030-03-01", "periodicity": "daily", "time": "12:00"},
    ).json()["id"]
    d = client.delete(f"/api/reminders/{rid}", headers=auth_headers)
    assert d.status_code == 204
    lst = client.get("/api/reminders", headers=auth_headers).json()
    assert all(x["id"] != rid for x in lst)


def test_user_cannot_get_or_delete_foreign_reminder(client: TestClient) -> None:
    user_a = register_user(client, password="pa")
    headers_a = {"Authorization": f"Bearer {user_a['accessToken']}"}
    rid = client.post(
        "/api/reminders",
        headers=headers_a,
        json={"name": "SecretMed", "date": "2030-04-01", "periodicity": "daily", "time": "08:00"},
    ).json()["id"]

    user_b = register_user(client, password="pb")
    headers_b = {"Authorization": f"Bearer {user_b['accessToken']}"}

    assert client.get(f"/api/reminders/{rid}", headers=headers_b).status_code == 404
    assert client.delete(f"/api/reminders/{rid}", headers=headers_b).status_code == 404
