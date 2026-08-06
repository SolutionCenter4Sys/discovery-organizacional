import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const pdfPath = process.env.IMPORT_FIXTURE_PDF_PATH ?? "";
const hasPdf = pdfPath.length > 0 && existsSync(pdfPath);
const hasOpenAi = Boolean(process.env.OPENAI_API_KEY?.trim());

/**
 * Runner Vitest bloqueado por resolução zod/v4 no bundle Vite.
 * Caminho canônico: npm run extract-golden (tsx + pipeline produção).
 */
describe.skip("golden extract runner (use npm run extract-golden)", () => {
  it("documentação — executar scripts/extract-golden-production.mjs via tsx", () => {
    expect(hasPdf && hasOpenAi).toBe(true);
  });
});
