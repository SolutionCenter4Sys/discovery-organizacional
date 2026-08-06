import { readFileSync } from "node:fs";

const buf = readFileSync(process.argv[2]);
const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
const { OPS } = pdfjs;
const doc = await pdfjs.getDocument({ data: new Uint8Array(buf), disableFontFace: true }).promise;
const page = await doc.getPage(1);
const vp = page.getViewport({ scale: 1 });
const ops = await page.getOperatorList();

const IDENTITY = [1, 0, 0, 1, 0, 0];
function multiply(a, b) {
  return [
    a[0] * b[0] + a[2] * b[1],
    a[1] * b[0] + a[3] * b[1],
    a[0] * b[2] + a[2] * b[3],
    a[1] * b[2] + a[3] * b[3],
    a[0] * b[4] + a[2] * b[5] + a[4],
    a[1] * b[4] + a[3] * b[5] + a[5],
  ];
}
function apply(m, p) {
  return { x: m[0] * p.x + m[2] * p.y + m[4], y: m[1] * p.x + m[3] * p.y + m[5] };
}

const stack = [IDENTITY];
let ctm = IDENTITY;
const strokeSizes = [];

for (let i = 0; i < ops.fnArray.length; i++) {
  const fn = ops.fnArray[i];
  const args = ops.argsArray[i];
  if (fn === OPS.save) stack.push(ctm);
  else if (fn === OPS.restore) ctm = stack.pop() ?? IDENTITY;
  else if (fn === OPS.transform) {
    const [a, b, c, d, e, f] = args;
    ctm = multiply(ctm, [a, b, c, d, e, f]);
  } else if (fn === OPS.constructPath && typeof args[0] === "number" && args[2]) {
    const paintOp = args[0];
    if (paintOp !== OPS.stroke && paintOp !== OPS.closeStroke) continue;
    const mm = args[2];
    const x0 = mm[0];
    const y0 = mm[1];
    const x1 = mm[2];
    const y1 = mm[3];
    const p0 = apply(ctm, { x: x0, y: y0 });
    const p1 = apply(ctm, { x: x1, y: y1 });
    const w = Math.abs(p1.x - p0.x);
    const h = Math.abs(p1.y - p0.y);
    strokeSizes.push({ w, h, len: Math.hypot(p1.x - p0.x, p1.y - p0.y), local: { x0, y0, x1, y1 } });
  }
}

strokeSizes.sort((a, b) => b.len - a.len);
console.log("top strokes by len", strokeSizes.slice(0, 15));
console.log(
  "thin long",
  strokeSizes.filter((s) => Math.min(s.w, s.h) < 2 && s.len > 15).length
);
