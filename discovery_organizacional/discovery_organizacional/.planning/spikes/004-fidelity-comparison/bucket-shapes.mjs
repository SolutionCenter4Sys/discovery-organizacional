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
function bboxFromPoints(pts, vh) {
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  return { x: minX, y: vh - maxY, width: maxX - minX, height: maxY - minY };
}

const stack = [IDENTITY];
let ctm = IDENTITY;
const buckets = { small: 0, medium: 0, large: 0 };
const mediumSamples = [];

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
    if (paintOp !== OPS.fill && paintOp !== OPS.eoFill && paintOp !== OPS.endPath && paintOp !== 28 && paintOp !== 22) continue;
    const mm = args[2];
    const x0 = mm[0];
    const y0 = mm[1];
    const x1 = mm[2];
    const y1 = mm[3];
    if (typeof x0 !== "number") continue;
    const pts = [
      apply(ctm, { x: x0, y: y0 }),
      apply(ctm, { x: x1, y: y0 }),
      apply(ctm, { x: x1, y: y1 }),
      apply(ctm, { x: x0, y: y1 }),
    ];
    const bb = bboxFromPoints(pts, vp.height);
    const area = bb.width * bb.height;
    if (area < 30) continue;
    if (bb.height < 15 || bb.width < 20) {
      buckets.small++;
    } else if (bb.height < 35 && bb.width < 120) {
      buckets.medium++;
      if (mediumSamples.length < 15) mediumSamples.push({ bb, paintOp });
    } else {
      buckets.large++;
    }
  }
}
console.log({ buckets, mediumSamples });
