#!/usr/bin/env python3
"""
Renderiza a página 1 inteira em PNG alto DPI (PyMuPDF).

stdin: base64 do PDF
argv:  [scale]
stdout: JSON {ok, page:{w,h}, scale, width, height, b64}
"""
from __future__ import annotations

import base64
import json
import sys

import fitz


def main() -> None:
    scale = float(sys.argv[1]) if len(sys.argv) > 1 else 4.0

    raw = sys.stdin.read().strip()
    pdf_bytes = base64.b64decode(raw)
    doc = fitz.open(stream=pdf_bytes, filetype="pdf")
    page = doc[0]
    rect = page.rect
    pw, ph = rect.width, rect.height
    mat = fitz.Matrix(scale, scale)
    pix = page.get_pixmap(matrix=mat)
    b64 = base64.b64encode(pix.tobytes("png")).decode("ascii")

    out = {
        "ok": True,
        "page": {"w": round(pw, 2), "h": round(ph, 2)},
        "scale": scale,
        "width": pix.width,
        "height": pix.height,
        "b64": b64,
    }
    sys.stdout.reconfigure(encoding="utf-8")
    print(json.dumps(out), flush=True)
    doc.close()


if __name__ == "__main__":
    main()
