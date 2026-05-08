from __future__ import annotations

import logging
import re
from typing import Any

import httpx

from ..config import Settings

logger = logging.getLogger(__name__)

OPENFDA_LABEL_URL = "https://api.fda.gov/drug/label.json"
OPENFDA_DOCS_URL = "https://open.fda.gov/apis/drug/label/"


def _sanitize_query(query: str) -> str:
    q = query.strip()
    q = re.sub(r'[\n\r\t"\'\\]', "", q)
    q = re.sub(r"\s+", " ", q).strip()
    return q[:100]


def _quote_search_fragment(term: str) -> str:
    return term.replace('"', "").strip()


OPENFDA_IDENTITY_FIELDS = ("brand_name", "generic_name", "substance_name", "product_ndc")


def _normalize_match_token(s: str) -> str:
    return s.lower().strip()


def _identifier_matches_query(term_norm: str, value: str) -> bool:
    """Запрос (в lower) содержится в значении поля (в lower), напр. aspirin ⊂ 'low dose aspirin'."""
    if not term_norm or not value:
        return False
    vn = _normalize_match_token(value)
    if not vn:
        return False
    return term_norm in vn


def _label_relevant_to_query(term: str, label: dict[str, Any]) -> bool:
    """Релевантность только по идентификаторам openFDA; не по тексту инструкции."""
    term_norm = _normalize_match_token(term)
    if not term_norm:
        return False
    openfda_raw = label.get("openfda")
    if not isinstance(openfda_raw, dict):
        return False
    for key in OPENFDA_IDENTITY_FIELDS:
        vals = openfda_raw.get(key)
        if isinstance(vals, list):
            for item in vals:
                if isinstance(item, str) and _identifier_matches_query(term_norm, item):
                    return True
        elif isinstance(vals, str) and _identifier_matches_query(term_norm, vals):
            return True
    return False


def _label_short_description(label: dict[str, Any]) -> str:
    openfda_raw = label.get("openfda")
    if not isinstance(openfda_raw, dict):
        return "openfda=missing"
    bn = openfda_raw.get("brand_name")
    gn = openfda_raw.get("generic_name")
    b0 = bn[0] if isinstance(bn, list) and bn and isinstance(bn[0], str) else None
    g0 = gn[0] if isinstance(gn, list) and gn and isinstance(gn[0], str) else None
    return f"brand={b0!r} generic={g0!r}"


def _relevance_fail_reason(term: str, label: dict[str, Any]) -> str:
    term_norm = _normalize_match_token(term)
    openfda_raw = label.get("openfda")
    if not isinstance(openfda_raw, dict):
        return "нет блока openfda"
    parts: list[str] = []
    for key in OPENFDA_IDENTITY_FIELDS:
        vals = openfda_raw.get(key)
        if isinstance(vals, list):
            flat = [v for v in vals if isinstance(v, str) and v.strip()]
            if flat:
                parts.append(f"{key}={flat[:5]!r}")
        elif isinstance(vals, str) and vals.strip():
            parts.append(f"{key}={vals!r}")
    if not parts:
        return "openfda без brand/generic/substance/product_ndc"
    return f"подстрока {term_norm!r} не найдена среди идентификаторов; " + "; ".join(parts[:8])


def _strict_search_queries(fragment: str) -> list[str]:
    """Простые последовательные запросы (без составного OR)."""
    return [
        f'openfda.brand_name:"{fragment}"',
        f'openfda.generic_name:"{fragment}"',
        f'openfda.substance_name:"{fragment}"',
        f"openfda.brand_name:{fragment}",
        f"openfda.generic_name:{fragment}",
        f"openfda.substance_name:{fragment}",
    ]


def _pick_first_relevant_with_logs(
    results: list[dict[str, Any]],
    term: str,
    search_expr: str,
) -> dict[str, Any] | None:
    for idx, label in enumerate(results):
        if _label_relevant_to_query(term, label):
            logger.info(
                "DrugInfo: selected result[%d] search=%r preview=%s",
                idx,
                search_expr,
                _label_short_description(label),
            )
            return label
        logger.info(
            "DrugInfo: skipped result[%d] search=%r %s",
            idx,
            search_expr,
            _relevance_fail_reason(term, label),
        )
    return None


def _join_label_text(label: dict[str, Any], *field_names: str, max_len: int = 8000) -> str | None:
    chunks: list[str] = []
    for fn in field_names:
        v = label.get(fn)
        if isinstance(v, list):
            for item in v:
                if isinstance(item, str) and item.strip():
                    chunks.append(item.strip())
        elif isinstance(v, str) and v.strip():
            chunks.append(v.strip())
    if not chunks:
        return None
    text = "\n\n".join(chunks)
    return text[:max_len] if len(text) > max_len else text


class DrugInfoService:
    """Справочная информация через открытый openFDA Drug Label API."""

    def __init__(self, settings: Settings) -> None:
        self._settings = settings
        self._timeout = settings.openfda_timeout_seconds
        self._cache: dict[str, dict[str, Any]] = {}

    def search_drug(self, query: str) -> dict[str, Any]:
        term = _sanitize_query(query)
        if len(term) < 2:
            return self._empty_not_found(query)

        cache_key = term.lower()
        if cache_key in self._cache:
            logger.debug("DrugInfo: cache hit query=%s", cache_key)
            return self._cache[cache_key]

        fragment = _quote_search_fragment(term)
        label: dict[str, Any] | None = None

        for search_expr in _strict_search_queries(fragment):
            results, err = self._fetch_results(search_expr)
            if err:
                logger.warning("DrugInfo: openFDA error on search=%r err=%s", search_expr, err)
                out = self._empty(query, found=False, error=err)
                self._cache[cache_key] = out
                return out
            logger.info(
                "DrugInfo: openFDA search=%r results_count=%d",
                search_expr,
                len(results),
            )
            label = _pick_first_relevant_with_logs(results, term, search_expr)
            if label is not None:
                break

        if label is None:
            fb_search = term
            fallback_results, err_fb = self._fetch_results(fb_search)
            if err_fb:
                logger.warning("DrugInfo: openFDA error on fallback search=%r err=%s", fb_search, err_fb)
                out = self._empty(query, found=False, error=err_fb)
                self._cache[cache_key] = out
                return out
            logger.info(
                "DrugInfo: openFDA fallback search=%r results_count=%d",
                fb_search,
                len(fallback_results),
            )
            label = _pick_first_relevant_with_logs(fallback_results, term, fb_search)

        if label is None:
            logger.info(
                "DrugInfo: no relevant label for query=%r after strict tries and fallback",
                term,
            )
            out = self._empty_not_found(query)
            self._cache[cache_key] = out
            return out

        out = self._from_label(query, label)
        self._cache[cache_key] = out
        return out

    def _params(self, search: str) -> dict[str, str | int]:
        p: dict[str, str | int] = {"search": search, "limit": 10}
        key = (self._settings.openfda_api_key or "").strip()
        if key:
            p["api_key"] = key
        return p

    def _fetch_results(self, search: str) -> tuple[list[dict[str, Any]] | None, str | None]:
        """
        Возвращает (results, user_error).
        results=None только при «жёсткой» ошибке (таймаут, сеть, 429, 5xx).
        """
        try:
            with httpx.Client(timeout=self._timeout) as client:
                r = client.get(OPENFDA_LABEL_URL, params=self._params(search))
        except httpx.TimeoutException:
            logger.warning("DrugInfo: openFDA timeout search=%s", search[:80])
            return None, "Внешний API openFDA не ответил вовремя."
        except httpx.RequestError as e:
            logger.warning("DrugInfo: openFDA network: %s", e)
            return None, "Не удалось подключиться к openFDA."

        if r.status_code == 429:
            return None, "Превышен лимит запросов openFDA. Попробуйте позже."
        if r.status_code >= 500:
            return None, "openFDA временно недоступен."
        if r.status_code == 404 or 400 <= r.status_code < 500:
            return [], None

        try:
            data = r.json()
        except ValueError:
            logger.warning("DrugInfo: openFDA non-JSON status=%s", r.status_code)
            return [], None

        if not isinstance(data, dict):
            return [], None

        raw = data.get("results")
        if not isinstance(raw, list):
            return [], None
        out: list[dict[str, Any]] = [x for x in raw if isinstance(x, dict)]
        return out, None

    def _empty_not_found(self, query: str) -> dict[str, Any]:
        return self._empty(query, found=False, error=None)

    def _empty(self, query: str, *, found: bool, error: str | None) -> dict[str, Any]:
        return {
            "query": query.strip(),
            "found": found,
            "name": None,
            "brandNames": [],
            "genericNames": [],
            "purpose": None,
            "indications": None,
            "warnings": None,
            "dosage": None,
            "source": "openFDA Drug Label API",
            "sourceUrl": OPENFDA_DOCS_URL,
            "error": error,
        }

    def _from_label(self, original_query: str, label: dict[str, Any]) -> dict[str, Any]:
        openfda_raw = label.get("openfda")
        openfda: dict[str, Any] = openfda_raw if isinstance(openfda_raw, dict) else {}

        bn = openfda.get("brand_name") or []
        gn = openfda.get("generic_name") or []
        brand_names = [str(x).strip() for x in bn if x is not None and str(x).strip()]
        generic_names = [str(x).strip() for x in gn if x is not None and str(x).strip()]

        name = brand_names[0] if brand_names else (generic_names[0] if generic_names else None)

        purpose = _join_label_text(label, "purpose")
        indications = _join_label_text(label, "indications_and_usage")
        warnings = _join_label_text(label, "warnings", "warnings_and_cautions", "contraindications_and_warnings")
        dosage = _join_label_text(label, "dosage_and_administration")

        found = bool(
            name or brand_names or generic_names or purpose or indications or warnings or dosage,
        )
        return {
            "query": original_query.strip(),
            "found": found,
            "name": name,
            "brandNames": brand_names,
            "genericNames": generic_names,
            "purpose": purpose,
            "indications": indications,
            "warnings": warnings,
            "dosage": dosage,
            "source": "openFDA Drug Label API",
            "sourceUrl": OPENFDA_DOCS_URL,
            "error": None,
        }
