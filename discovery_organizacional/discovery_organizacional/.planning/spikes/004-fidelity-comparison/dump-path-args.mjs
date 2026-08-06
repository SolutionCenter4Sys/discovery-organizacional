import { readFileSync } from "node:fs";

const buf = readFileSync(process.argv[2]);
const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
const doc = await pdfjs.getDocument({ data: new Uint8Array(buf), disableFontFace: true }).promise;
const page = await doc.getPage(1);
const ops = await page.getOperatorList();
const { OPS } = pdfjs;
const vh = page.getViewport({ scale: 1 }).height;

const samples = [];
for (let i = 0; i < ops.fnArray.length; i++) {
  if (ops.fnArray[i] !== OPS.constructPath) continue;
  const args = ops.argsArray[i];
  const mm = args[2];
  if (!mm) continue;
  const w = (mm[2] ?? mm["2"]) - (mm[0] ?? mm["0"]);
  const h = (mm[3] ?? mm["3"]) - (mm[1] ?? mm["1"]);
  if (w > 0 && w < 200 && h > 0 && h < 100) {
    samples.push({ paintOp: args[0], minMax: mm, w, h });
    if (samples.length >= 10) break;
  }
}
console.log(JSON.stringify(samples, null, 2));
