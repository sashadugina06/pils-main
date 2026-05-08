from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends, Query

from ..api_schemas import DrugInfoResponse
from ..config import settings
from ..deps import get_current_user
from ..services.drug_info_service import DrugInfoService

router = APIRouter(tags=["drug-info"])

_drug_service: DrugInfoService | None = None


def get_drug_info_service() -> DrugInfoService:
    global _drug_service
    if _drug_service is None:
        _drug_service = DrugInfoService(settings)
    return _drug_service


@router.get("/drug-info", response_model=DrugInfoResponse)
def get_drug_info(
    query: Annotated[str, Query(min_length=2, max_length=100)],
    _: Annotated[dict, Depends(get_current_user)],
    svc: DrugInfoService = Depends(get_drug_info_service),
) -> DrugInfoResponse:
    """
    Справка по препарату (openFDA Drug Label). Требуется JWT в Authorization: Bearer.
    """
    data = svc.search_drug(query)
    return DrugInfoResponse.model_validate(data)
