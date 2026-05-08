from __future__ import annotations

from typing import Any

import pytest
from fastapi.testclient import TestClient

from app.routers import drug_info


@pytest.fixture
def mock_drug_service(app) -> Any:
    """Подмена DrugInfoService: без реальных запросов к openFDA."""

    class FakeDrugSvc:
        def search_drug(self, query: str) -> dict[str, Any]:
            return {
                "query": query.strip(),
                "found": True,
                "name": "Mock Drug",
                "brandNames": ["Mock Drug"],
                "genericNames": ["mock_generic"],
                "purpose": "Тестовое назначение",
                "indications": None,
                "warnings": None,
                "dosage": None,
                "source": "openFDA Drug Label API",
                "sourceUrl": "https://open.fda.gov/apis/drug/label/",
                "error": None,
            }

    fake = FakeDrugSvc()
    app.dependency_overrides[drug_info.get_drug_info_service] = lambda: fake
    yield fake
    app.dependency_overrides.pop(drug_info.get_drug_info_service, None)


def test_drug_info_without_token_401(client: TestClient) -> None:
    r = client.get("/api/drug-info", params={"query": "aspirin"})
    assert r.status_code == 401


def test_drug_info_with_token_uses_service(
    client: TestClient,
    auth_headers: dict[str, str],
    mock_drug_service: Any,
) -> None:
    r = client.get("/api/drug-info", params={"query": "aspirin"}, headers=auth_headers)
    assert r.status_code == 200
    data = r.json()
    assert data["found"] is True
    assert data["name"] == "Mock Drug"
