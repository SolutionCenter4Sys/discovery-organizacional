/** Análise profunda de constructPath em PDF Skia real */
import { readFileSync, writeFileSync } from "node:fs";

const pdfPath = process.argv[2] ?? "c:\\Users\\PedroRobertRezende\\Downloads\\003 Negócios (1).pdf";
const buffer = readFileSync(pdfPath);
const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
const doc = await pdfjs.getDocument({ data: new Uint8Array(buffer), disableFontFace: true }).promise;
const page = await doc.getPage(1);
const viewport = page.getViewport({ scale: 1 });
const ops = await page.getOperatorList();
const { OPS } = pdfjs;

const patterns = {};
const pathDetails = [];
let pendingPath = null;
let shapesFromRect19 = 0;
let shapesFromBezier = 0;
let lines = 0;
let unknownPaths = 0;

function classifyConstructPath(args) {
  const opChunk = args[0];
  const coordChunk = args[1];
  if (!Array.isArray(opChunk)) return "invalid";
  const key = `[${opChunk.join(",")}]`;
  patterns[key] = (patterns[key] ?? 0) + 1;

  if (opChunk.length === 1 && opChunk[0] === 19 && coordChunk?.length === 4) return "rect19";
  if (opChunk.includes(13) && opChunk.includes(14)) return "line";
  if (opChunk.includes(15)) return "bezier";
  if (opChunk.includes(19)) return "closed_other";
  return "other";
}

for (let i = 0; i < ops.fnArray.length; i++) {
  const fn = ops.fnArray[i];
  const args = ops.argsArray[i];
  if (fn === OPS.constructPath) {
    const kind = classifyConstructPath(args);
    if (pathDetails.length < 20) pathDetails.push({ kind, args });
    pendingPath = kind;
  } else if (fn === OPS.fill || fn === OPS.eoFill || fn === OPS.fillStroke || fn === OPS.eoFillStroke || fn === OPS.stroke) {
    if (pendingPath === "rect19") shapesFromRect19++;
    else if (pendingPath === "bezier" || pendingPath === "closed_other") shapesFromBezier++;
    else if (pendingPath === "line") lines++;
    else if (pendingPath) unknownPaths++;
    pendingPath = null;
  }
}

const textContent = await page.getTextContent();
const texts = textContent.items.filter((it) => "str" in it && it.str?.trim());

const report = {
  file: pdfPath,
  viewport: { w: viewport.width, h: viewport.height },
  constructPathCount: patterns,
  totals: { shapesFromRect19, shapesFromBezier, lines, unknownPaths },
  pathSamples: pathDetails,
  textCount: texts.length,
};

writeFileSync(".planning/spikes/003-pdf-vector-extractor-proto/skia-analysis.json", JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
