# Offline OCR — technical feasibility and implementation gate

## Decision

Prototype a separate **Extract text from scanned PDF or image** tool, not an invisible fallback in the existing text extractor. Start with English printed text, local JPEG/PNG/WebP and selected PDF pages. Return editable text and TXT, with an explicit accuracy warning. Consider searchable PDF creation only after OCR position/rotation and text-layer verification are independently tested; it is not part of version one.

Use PDF.js (already pinned in Sets) to render pages, then evaluate Tesseract.js with a pinned matching Tesseract core and the English LSTM fast language data. Tesseract.js is an image OCR engine; the input PDF must first be rasterised. The upstream browser worker normally retrieves its core and language assets separately, so simply calling createWorker with its defaults does not meet Sets' offline contract.

Primary references (reviewed 28 December 2026):
- [Tesseract.js local installation](https://github.com/naptha/tesseract.js/blob/master/docs/local-installation.md)
- [Tesseract.js API](https://github.com/naptha/tesseract.js/blob/master/docs/api.md)
- [PDF input discussion](https://github.com/naptha/tesseract.js/issues/479)
- [Tesseract trained data guidance](https://github.com/tesseract-ocr/tessdoc/blob/main/Data-Files.md)
- [Fast language models](https://github.com/tesseract-ocr/tessdata_fast)
- [Tesseract.js performance notes](https://github.com/naptha/tesseract.js/blob/master/docs/performance.md)

## Prototype steps

1. Select and pin mutually compatible JS, core and English model versions. Document the licences, NOTICE requirements and model SHA-256. Acquire approved assets at **build** time only, with integrity checks. Record actual minified and compressed standalone sizes; do not promise a size before measuring.
2. Create a separate unregistered proof of concept. Test Uint8Array/in-memory model initialisation against the exact pinned API. Investigate a bundled worker plus embedded WASM and model buffers, rather than making URL-based runtime model requests. If using a low-level core adapter, confirm licensing and maintainability.
3. The existing standalone policy seals network connections and hash-authorises scripts. A local asset URL is not automatically compatible with that policy. Do not weaken connect-src or introduce network fallback. Scope a WASM execution directive only to the OCR tool if needed, as already done for document-to-Markdown. Avoid CDN worker/core defaults, persistent language caches and any remote OCR service.
4. Render PDF pages one at a time using PDF.js. Start at 200 DPI, offer 300 DPI for harder scans, enforce a source/page-pixel and total-page limit, and recycle canvases. Reuse one OCR worker across pages; terminate when replacing files or cancelling. Avoid parallel workers on mobile. Prototype with at most ten pages, increasing only after memory profiling.
5. Identify pages with selectable text and offer the existing PDF text extractor first; this avoids expensive raster recognition unnecessarily. For image-only pages, provide progress, page-labelled output and a copy/download action. Never silently combine partial OCR results with a claim of complete extraction. Warn about handwriting, tables, multi-column reading order, low contrast, rotated scans and incorrect characters.

## Acceptance before registering the tool

- A fresh Chromium, Firefox and WebKit profile opens the generated standalone HTML directly from file, with **zero remote requests** on first recognition, no warm language cache and no network fallback.
- Verify an English synthetic printed fixture, real scanned reports with mixed page layouts, a rotated page, a low-quality scan, and an empty page. Measure recognition accuracy against known ground truth, not model confidence alone.
- Compare 200 and 300 DPI latency, peak memory, output size and low-memory behaviour on a representative Android and iOS device. Make limits and cancellation meaningful.
- Test failure paths: unsupported formats, corrupt PDFs, cancelled jobs, oversized inputs, missing/corrupt assets and worker initialisation failure. No silent partial export.
- Preserve the same hosted and standalone CSP/integrity checks, add first-run browser smoke fixtures, and verify the full build size. No shipped user-facing OCR claim until all gates pass.

## Other PDF work

- Search-assisted redaction: use PDF.js text placement only to suggest rectangles. Selection and confirmation must remain manual because text extraction may differ from visible page geometry. Preserve the existing raster-redaction path and post-export review; never call a suggested rectangle a guaranteed redaction.
- PDF compression: an image-only raster rebuild can visibly reduce some scanned PDFs but may also make files larger, remove searchable text, forms, signatures and links, and reduce detail. Investigate a clearly labelled scan-compression mode before promising general-purpose or lossless compression.
- Password protection: evaluate a genuinely interoperable encryption library with explicit algorithm/permissions and tests in multiple PDF readers; do not confuse PDF edit restrictions or metadata removal with encryption.
