#!/usr/bin/env python3
"""
Extrai spans de texto com bbox de um PDF (página 1) via PyMuPDF.
Entrada: base64 do PDF em stdin. Saída: JSON em stdout.

Equivalente ao pipeline do chat:
  fitz.open → page.get_text('dict') → spans ordenados por (y, x)
"""
from __future__ import annotations

import base64
import json
import sys

try:
    import fitz  # PyMuPDF
except ImportError:
    print(
        json.dumps(
            {
                "ok": False,
                "error": "PyMuPDF não instalado. Rode: pip install pymupdf",
            }
        ),
        flush=True,
    )
    sys.exit(2)


def extract_spans(pdf_bytes: bytes) -> dict:
    doc = fitz.open(stream=pdf_bytes, filetype="pdf")
    try:
        page = doc[0]
        rect = page.rect
        items: list[dict] = []

        for block in page.get_text("dict").get("blocks", []):
            if block.get("type") != 0:
                continue
            for line in block.get("lines", []):
                for span in line.get("spans", []):
                    text = (span.get("text") or "").strip()
                    if not text:
                        continue
                    x0, y0, x1, y1 = span["bbox"]
                    items.append(
                        {
                            "x": round(x0, 2),
                            "y": round(y0, 2),
                            "x1": round(x1, 2),
                            "y1": round(y1, 2),
                            "text": text,
                        }
                    )

        items.sort(key=lambda s: (s["y"], s["x"]))
        return {
            "ok": True,
            "pageCount": doc.page_count,
            "page": {
                "width": round(rect.width, 4),
                "height": round(rect.height, 4),
            },
            "spanCount": len(items),
            "spans": items,
        }
    finally:
        doc.close()


def main() -> None:
    raw = sys.stdin.read().strip()
    if not raw:
        print(json.dumps({"ok": False, "error": "stdin vazio"}), flush=True)
        sys.exit(1)
    try:
        pdf_bytes = base64.b64decode(raw)
    except Exception as exc:
        print(json.dumps({"ok": False, "error": f"base64 inválido: {exc}"}), flush=True)
        sys.exit(1)

    result = extract_spans(pdf_bytes)
    sys.stdout.reconfigure(encoding="utf-8")  # type: ignore[attr-defined]
    print(json.dumps(result, ensure_ascii=False), flush=True)


if __name__ == "__main__":
    main()
