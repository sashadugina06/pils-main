from __future__ import annotations

from fastapi.testclient import TestClient


def test_user_forbidden_on_admin_users_endpoint(
    client: TestClient,
    regular_user_tokens: dict,
) -> None:
    """Второй зарегистрированный пользователь — role=user; /api/users только для admin."""
    headers = {"Authorization": f"Bearer {regular_user_tokens['accessToken']}"}
    r = client.get("/api/users", headers=headers)
    assert r.status_code == 403
