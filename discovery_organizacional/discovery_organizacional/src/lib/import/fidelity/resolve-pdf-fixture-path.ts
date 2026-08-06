import { existsSync } from "node:fs";
import { join } from "node:path";

const DEFAULT_FIXTURES_DIR = join(
  process.cwd(),
  "src/lib/import/__fixtures__/pdfs"
);

/**
 * Resolve caminho de um PDF de regressão.
 * Ordem: IMPORT_FIXTURE_PDFS_DIR → __fixtures__/pdfs/
 */
export function resolvePdfFixturePath(fileName: string): string | null {
  const candidates: string[] = [];

  const envDir = process.env.IMPORT_FIXTURE_PDFS_DIR?.trim();
  if (envDir) {
    candidates.push(join(envDir, fileName));
  }

  candidates.push(join(DEFAULT_FIXTURES_DIR, fileName));

  for (const candidate of candidates) {
    if (existsSync(candidate)) return candidate;
  }

  return null;
}

export function listAvailablePdfFixtures(
  fileNames: string[]
): { fileName: string; path: string }[] {
  const found: { fileName: string; path: string }[] = [];
  for (const fileName of fileNames) {
    const path = resolvePdfFixturePath(fileName);
    if (path) found.push({ fileName, path });
  }
  return found;
}
