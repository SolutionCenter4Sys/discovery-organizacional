/**
 * Spike 001 — inspeciona operadores e texto de um PDF vetorial via pdfjs-dist.
 * Uso: node .planning/spikes/001-pdfjs-operator-probe/probe.mjs [caminho.pdf]
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));

async function loadPdfJs() {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  return pdfjs;
}

function summarizeOperators(ops, fnArray, OPS) {
  const counts = {};
  const pathSamples = [];
  const strokeSamples = [];
  const fillSamples = [];

  for (let i = 0; i < ops.fnArray.length; i++) {
    const fn = ops.fnArray[i];
    const name =
      Object.entries(OPS).find(([, v]) => v === fn)?.[0] ?? `op_${fn}`;
    counts[name] = (counts[name] ?? 0) + 1;

    if (name === "rectangle" && pathSamples.length < 5) {
      const args = ops.argsArray[i];
      pathSamples.push({ type: "re", args });
    }
    if (name === "constructPath" && pathSamples.length < 12) {
      const args = ops.argsArray[i];
      pathSamples.push({ type: "constructPath", args: summarizePathArgs(args) });
    }
    if (name === "stroke" && strokeSamples.length < 3) strokeSamples.push(i);
    if (name === "fill" && fillSamples.length < 3) fillSamples.push(i);
  }

  return { counts, pathSamples, strokeSamples, fillSamples };
}

function summarizePathArgs(args) {
  if (!Array.isArray(args)) return args;
  const [ops, ...coords] = args;
  if (!Array.isArray(ops)) return { raw: "unknown" };
  const segments = [];
  let ci = 0;
  for (const op of ops) {
    if (op === 13) {
      segments.push({ op: "moveTo", x: coords[ci], y: coords[ci + 1] });
      ci += 2;
    } else if (op === 14) {
      segments.push({ op: "lineTo", x: coords[ci], y: coords[ci + 1] });
      ci += 2;
    } else if (op === 15) {
      segments.push({
        op: "curveTo",
        x1: coords[ci],
        y1: coords[ci + 1],
        x2: coords[ci + 2],
        y2: coords[ci + 3],
        x: coords[ci + 4],
        y: coords[ci + 5],
      });
      ci += 6;
    } else if (op === 19) {
      segments.push({ op: "closePath" });
    } else if (op === 12) {
      segments.push({
        op: "rect",
        x: coords[ci],
        y: coords[ci + 1],
        w: coords[ci + 2],
        h: coords[ci + 3],
      });
      ci += 4;
    } else {
      segments.push({ op: `unknown_${op}` });
    }
  }
  return segments;
}

async function probePdf(pdfPath) {
  const pdfjs = await loadPdfJs();
  const { OPS } = pdfjs;

  const buffer = readFileSync(pdfPath);
  const data = new Uint8Array(buffer);
  const doc = await pdfjs.getDocument({ data, useSystemFonts: true }).promise;

  const meta = await doc.getMetadata().catch(() => ({ info: {} }));
  const page = await doc.getPage(1);
  const viewport = page.getViewport({ scale: 1 });
  const ops = await page.getOperatorList();
  const textContent = await page.getTextContent();

  const opSummary = summarizeOperators(ops, ops.fnArray, OPS);

  const textItems = textContent.items
    .filter((it) => "str" in it && it.str.trim())
    .map((it) => ({
      str: it.str.trim(),
      x: Math.round(it.transform[4]),
      y: Math.round(it.transform[5]),
      width: Math.round(it.width ?? 0),
      height: Math.round(it.height ?? 0),
    }));

  const report = {
    file: pdfPath,
    pageCount: doc.numPages,
    metadata: {
      title: meta.info?.Title,
      producer: meta.info?.Producer,
      creator: meta.info?.Creator,
    },
    viewport: {
      width: viewport.width,
      height: viewport.height,
    },
    operatorCounts: opSummary.counts,
    pathSamples: opSummary.pathSamples,
    textItemCount: textItems.length,
    textSamples: textItems.slice(0, 30),
    feasibility: {
      hasConstructPath: (opSummary.counts.constructPath ?? 0) > 0,
      hasRectangle: (opSummary.counts.rectangle ?? 0) > 0,
      hasText: textItems.length > 0,
      hasStroke: (opSummary.counts.stroke ?? 0) > 0,
    },
  };

  return report;
}

async function generateSyntheticPdf(outPath) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "pt", format: [500, 300] });

  doc.setProperties({
    title: "tmp-spike-test.svg",
    creator: "spike-001",
    producer: "jspdf-spike",
  });

  doc.setDrawColor(0);
  doc.setFillColor(255, 255, 255);
  doc.rect(40, 120, 100, 50, "FD");
  doc.text("Etapa A", 90, 150, { align: "center" });

  doc.rect(200, 120, 100, 50, "FD");
  doc.text("Etapa B", 250, 150, { align: "center" });

  doc.rect(360, 120, 100, 50, "FD");
  doc.text("Etapa C", 410, 150, { align: "center" });

  doc.setLineWidth(1);
  doc.line(140, 145, 198, 145);
  doc.line(300, 145, 358, 145);

  doc.rect(50, 20, 180, 40, "S");
  doc.setFontSize(9);
  doc.text("COMENTÁRIO: ignorar esta caixa", 60, 45);

  const buf = Buffer.from(doc.output("arraybuffer"));
  writeFileSync(outPath, buf);
  return outPath;
}

const argPath = process.argv[2];
const syntheticPath = join(__dirname, "synthetic-flow.pdf");

let pdfPath = argPath ? resolve(argPath) : syntheticPath;

if (!argPath) {
  await generateSyntheticPdf(syntheticPath);
  console.log(`[001] PDF sintético gerado: ${syntheticPath}`);
}

if (!existsSync(pdfPath)) {
  console.error(`Arquivo não encontrado: ${pdfPath}`);
  process.exit(1);
}

const report = await probePdf(pdfPath);
const outJson = join(__dirname, "probe-report.json");
writeFileSync(outJson, JSON.stringify(report, null, 2));

console.log("\n=== Spike 001: PDF.js Operator Probe ===\n");
console.log(`Arquivo: ${report.file}`);
console.log(`Producer: ${report.metadata.producer ?? "(n/a)"}`);
console.log(`Viewport: ${report.viewport.width}×${report.viewport.height}`);
console.log("\nOperadores (top 15):");
Object.entries(report.operatorCounts)
  .sort((a, b) => b[1] - a[1])
  .slice(0, 15)
  .forEach(([k, v]) => console.log(`  ${k}: ${v}`));
console.log(`\nTextos extraídos: ${report.textItemCount}`);
console.log("Amostras de texto:", report.textSamples.slice(0, 8));
console.log("\nFeasibility:", report.feasibility);
console.log(`\nRelatório completo: ${outJson}`);
