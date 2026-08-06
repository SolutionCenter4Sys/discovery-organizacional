import { readFileSync } from "node:fs";

const buf = readFileSync(process.argv[2]);
const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
const { OPS } = pdfjs;
const doc = await pdfjs.getDocument({ data: new Uint8Array(buf), disableFontFace: true }).promise;
const page = await doc.getPage(1);
const ops = await page.getOperatorList();

let minMaxFill = 0;
let minMaxStroke = 0;
let opCodesPath = 0;
let separateStroke = 0;

for (let i = 0; i < ops.fnArray.length; i++) {
  const fn = ops.fnArray[i];
  const args = ops.argsArray[i];
  if (fn === OPS.constructPath) {
    if (typeof args[0] === "number" && args[2]) {
      if (args[0] === OPS.stroke || args[0] === OPS.closeStroke) minMaxStroke++;
      else minMaxFill++;
    } else if (Array.isArray(args[0])) opCodesPath++;
  }
  if (fn === OPS.stroke && i > 0 && ops.fnArray[i - 1] !== OPS.constructPath) separateStroke++;
}

console.log({ minMaxFill, minMaxStroke, opCodesPath, separateStroke, totalOps: ops.fnArray.length });
