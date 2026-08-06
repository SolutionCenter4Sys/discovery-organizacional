#!/usr/bin/env python3
"""
Renderiza a página 1 em faixas horizontais sobrepostas em alto DPI (PyMuPDF).
Replica os "recortes seccionais" do pipeline manual para diagramas densos.

stdin: base64 do PDF
argv:  [scale] [nstrips] [overlap_frac]
stdout: JSON {page:{w,h}, scale, full:{w,h}, strips:[{ox,oy,w,h,b64}]}
        coords ox,oy em pixels da imagem cheia (page*scale).
"""
from __future__ import annotations
import base64, json, sys
import fitz

def main():
    scale = float(sys.argv[1]) if len(sys.argv) > 1 else 6.0
    nstrips = int(sys.argv[2]) if len(sys.argv) > 2 else 4
    overlap = float(sys.argv[3]) if len(sys.argv) > 3 else 0.12

    raw = sys.stdin.read().strip()
    pdf_bytes = base64.b64decode(raw)
    doc = fitz.open(stream=pdf_bytes, filetype="pdf")
    page = doc[0]
    rect = page.rect
    pw, ph = rect.width, rect.height
    full_w, full_h = pw * scale, ph * scale
    mat = fitz.Matrix(scale, scale)

    strips = []
    strip_w = pw / nstrips
    ov = strip_w * overlap
    for i in range(nstrips):
        x0 = max(0.0, i * strip_w - ov)
        x1 = min(pw, (i + 1) * strip_w + ov)
        clip = fitz.Rect(x0, 0, x1, ph)
        pix = page.get_pixmap(matrix=mat, clip=clip)
        b64 = base64.b64encode(pix.tobytes("png")).decode("ascii")
        strips.append({
            "ox": round(x0 * scale, 2),
            "oy": 0.0,
            "w": pix.width,
            "h": pix.height,
            "b64": b64,
        })

    out = {
        "ok": True,
        "page": {"w": round(pw, 2), "h": round(ph, 2)},
        "scale": scale,
        "full": {"w": round(full_w, 2), "h": round(full_h, 2)},
        "strips": strips,
    }
    sys.stdout.reconfigure(encoding="utf-8")
    print(json.dumps(out), flush=True)
    doc.close()

if __name__ == "__main__":
    main()
