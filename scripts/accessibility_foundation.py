#!/usr/bin/env python3
"""Apply deterministic, sitewide accessibility-foundation improvements."""

from __future__ import annotations

import re
from pathlib import Path

from site_scope import is_internal_app_path, marketing_html_files

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / "public"

RUNTIME_ASSETS = {
    "assets/insurance-logos.css",
    "assets/articles.css",
    "assets/components.css",
    "assets/home.css",
    "assets/modern.css",
    "assets/polish.css",
    "assets/section-pages.css",
    "assets/site-enhancements.js",
    "assets/analytics.js",
    "assets/workforce.css",
    "assets/workforce-contract.js",
    "assets/workforce.js",
    "assets/workforce-session.js",
    "assets/workforce-idle.js",
    "assets/workforce-staff.js",
    "assets/workforce-application.js",
    "assets/workforce-navigation.js",
    "assets/workforce-schedule.js",
    "assets/workforce-navigation.css",
    "assets/workforce-record-navigation.js",
    "assets/workforce-document-access.js",
    "assets/workforce-training.js",
    "assets/workforce-authorization-extract.js",
    "assets/workforce-caregiver-office.js",
    "assets/workforce-field-visits.js",
    "assets/workforce-form-workflow.js",
    "assets/workforce-authorization-member.js",
    "assets/workforce-remittances.js",
    "assets/workforce-remittances.css",
    "assets/workforce-reauth.js",
    "assets/workforce-signature-fields.js",
    "assets/workforce-directory-history.js",
    "assets/workforce-admission-library.js",
    "assets/workforce-admission-pack.js",
    "assets/workforce-document-fields.js",
    "assets/authorization-reader/jbig2_nowasm_fallback.js",
    "assets/authorization-reader/openjpeg_nowasm_fallback.js",
    "assets/workforce-office-tools.css",
    "assets/workforce-office-tools.js",
    "assets/workforce-opportunity-fields.js",
    "assets/workforce-private-pdf.js",
    "assets/authorization-reader/tesseract-core-lstm.wasm.js",
    "assets/authorization-reader/tesseract-core-relaxedsimd-lstm.wasm.js",
    "assets/authorization-reader/tesseract-core-relaxedsimd.wasm.js",
    "assets/authorization-reader/tesseract-core-simd-lstm.wasm.js",
    "assets/authorization-reader/tesseract-core-simd.wasm.js",
    "assets/authorization-reader/tesseract-core.wasm.js",
    "assets/authorization-reader/tesseract.esm.min.js",
    "assets/authorization-reader/worker.min.js",
    "assets/workforce-personnel.js",
    "assets/workforce-management.js",
    "assets/workforce-overlay.js",
    "assets/workforce-management-auth.js",
    "assets/workforce-management.css",
    "assets/workforce-address.js",
    "assets/workforce-readings.js",
    "assets/workforce-account.js",
    "assets/workforce-hha.js",
    "assets/workforce-matching.js",
    "assets/workforce-matching.css",
    "assets/workforce-hha-records.js",
    "assets/workforce-hha-records.css",
    "assets/workforce-board.js",
    "assets/workforce-camera.js",
    "assets/workforce-forms.js", "assets/workforce-signature.js",
    "assets/workforce-form-fields.js",
    "assets/workforce-form-layout.css",
}


def put_hero_inside_main(text: str) -> str:
    """Make the page heading and hero part of the primary landmark."""
    pattern = re.compile(
        r'(</header>)'
        r'((?:\s*<section\b[^>]*class=["\'][^"\']*\bpage-hero\b[^"\']*["\'][^>]*>)[\s\S]*?)'
        r'(<main\s+id=["\']main-content["\']\s+tabindex=["\']-1["\']>)',
        re.I | re.S,
    )
    return pattern.sub(r"\1\3\2", text, count=1)


def semantic_breadcrumbs(text: str) -> str:
    text = re.sub(
        r'<div\s+class=["\']breadcrumb["\']>',
        '<nav class="breadcrumb" aria-label="Breadcrumb">',
        text,
        flags=re.I,
    )
    # Breadcrumbs have no nested divs in the generated templates.
    if '<nav class="breadcrumb" aria-label="Breadcrumb">' in text:
        start = 0
        while True:
            start = text.find('<nav class="breadcrumb" aria-label="Breadcrumb">', start)
            if start < 0:
                break
            close = text.find("</div>", start)
            nav_close = text.find("</nav>", start)
            if close >= 0 and (nav_close < 0 or close < nav_close):
                text = text[:close] + "</nav>" + text[close + len("</div>") :]
            start += 1
    return text


def normalize_404_headings(path: Path, text: str) -> str:
    if path.name != "404.html":
        return text
    return re.sub(
        r'<h3>(Need Care\?|Find Your Area|Talk With Us)</h3>',
        r'<h2>\1</h2>',
        text,
    )


marketing_pages = marketing_html_files(PUBLIC)
changed = 0
for path in marketing_pages:
    original = path.read_text(errors="strict")
    text = put_hero_inside_main(original)
    text = semantic_breadcrumbs(text)
    text = normalize_404_headings(path, text)
    if text != original:
        path.write_text(text)
        changed += 1

removed_bytes = 0
removed_files = 0
for path in sorted(PUBLIC.rglob("*")):
    if not path.is_file() or path.suffix.lower() not in {".css", ".js"}:
        continue
    if is_internal_app_path(path, PUBLIC):
        continue
    relative = path.relative_to(PUBLIC).as_posix()
    if relative in RUNTIME_ASSETS:
        continue
    removed_bytes += path.stat().st_size
    removed_files += 1
    path.unlink()

print(
    f"Applied accessibility foundation to {len(marketing_pages)} marketing HTML files "
    f"({changed} changed); removed {removed_files} unused runtime files ({removed_bytes} bytes)."
)
