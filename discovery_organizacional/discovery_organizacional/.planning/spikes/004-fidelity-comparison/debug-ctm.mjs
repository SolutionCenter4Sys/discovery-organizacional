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
const samples = [];

for (let i = 0; i < ops.fnArray.length; i++) {
  const fn = ops.fnArray[i];
  const args = ops.argsArray[i];
  if (fn === OPS.save) stack.push(ctm);
  else if (fn === OPS.restore) ctm = stack.pop() ?? IDENTITY;
  else if (fn === OPS.transform) {
    const [a, b, c, d, e, f] = args;
    ctm = multiply(ctm, [a, b, c, d, e, f]);
  } else if (fn === OPS.constructPath) {
    const mm = args[2];
    if (!mm || typeof args[0] !== "number") continue;
    const x0 = mm[0];
    const y0 = mm[1];
    const x1 = mm[2];
    const y1 = mm[3];
    if (typeof x0 !== "number") continue;
    const w = x1 - x0;
    const h = y1 - y0;
    if (w > 50 && w < 200 && h > 10 && h < 80) {
      const corners = [
        apply(ctm, { x: x0, y: y0 }),
        apply(ctm, { x: x1, y: y1 }),
      ];
      samples.push({
        paintOp: args[0],
        minMax: { x0, y0, x1, y1, w, h },
        ctm: [...ctm],
        transformed: corners,
        viewport: { w: vp.width, h: vp.height },
      });
      if (samples.length >= 6) break;
    }
  }
}
console.log(JSON.stringify(samples, null, 2));

const xs = [];
for (const it of (await page.getTextContent()).items) {
  if ("str" in it && it.str?.trim()) xs.push(it.transform[4]);
}
console.log("text x range", Math.min(...xs), Math.max(...xs), "viewport", vp.width);
