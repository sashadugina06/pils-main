from __future__ import annotations

import json

from fastapi import APIRouter
from fastapi.responses import PlainTextResponse, Response

router_public = APIRouter(tags=["seo"])

# Публичные URL фронтенда (лабораторная среда)
FRONTEND_ORIGIN = "http://localhost:5173"
SITEMAP_URLS = [
    f"{FRONTEND_ORIGIN}/",
    f"{FRONTEND_ORIGIN}/login",
    f"{FRONTEND_ORIGIN}/register",
]

ROBOTS_BODY = """User-agent: *
Allow: /
Disallow: /settings
Disallow: /reminders
Disallow: /drug-info
Disallow: /admin
Disallow: /api/

Sitemap: http://localhost:8000/sitemap.xml
"""


@router_public.get("/robots.txt", response_class=PlainTextResponse)
def robots_txt() -> str:
    return ROBOTS_BODY


@router_public.get("/sitemap.xml")
def sitemap_xml() -> Response:
    lines = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ]
    for url in SITEMAP_URLS:
        lines.append("  <url>")
        lines.append(f"    <loc>{url}</loc>")
        lines.append("    <changefreq>weekly</changefreq>")
        lines.append("    <priority>0.8</priority>")
        lines.append("  </url>")
    lines.append("</urlset>")
    xml = "\n".join(lines) + "\n"
    return Response(content=xml, media_type="application/xml")


router_seo_api = APIRouter(prefix="/api/seo", tags=["seo"])


@router_seo_api.get("/json-ld")
def app_json_ld() -> Response:
    """JSON-LD описание веб-приложения для поисковых систем (UTF-8)."""
    data = {
        "@context": "https://schema.org",
        "@type": "WebApplication",
        "name": "PILS Meds Reminder",
        "description": "Веб-приложение для учёта приёма лекарств: календарь напоминаний, учётные записи.",
        "applicationCategory": "HealthApplication",
        "operatingSystem": "Web",
        "url": FRONTEND_ORIGIN,
    }
    return Response(
        content=json.dumps(data, ensure_ascii=False),
        media_type="application/ld+json; charset=utf-8",
    )
