#!/usr/bin/env node
/**
 * Promove draft → golden normalizado.
 * Uso: node scripts/promote-golden-draft.mjs
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const { promoteDraftToGolden } = await import(
  "../src/lib/import/fidelity/promote-golden-draft.ts"
);

const draftPath = join(
  ROOT,
  "src/lib/import/__fixtures__/003-negocios-account-plan.draft.json"
);
const draft = JSON.parse(readFileSync(draftPath, "utf-8"));

const golden = promoteDraftToGolden(draft, {
  version: 1,
  sourceFile: "003 Negócios 1.pdf",
  flowName: "Account Plan",
  curatedAt: new Date().toISOString(),
  curatedBy: "GOLDEN_EXTRACT",
  notes:
    "Promovido de extração pdf-fusion real (003 Negócios (1).pdf) com dedup por label",
    annotationsRef: [
      { nodeLabel: "Fluxo de prospecção institucional", minCount: 1 },
      { nodeLabel: "Qualificação", minCount: 1 },
    ],
});

const outPath = join(
  ROOT,
  "src/lib/import/__fixtures__/003-negocios-account-plan.golden.json"
);
writeFileSync(outPath, JSON.stringify(golden, null, 2), "utf-8");
console.log(
  `Golden: ${outPath} | nós=${golden.nodes.length} arestas=${golden.edges.length}`
);
