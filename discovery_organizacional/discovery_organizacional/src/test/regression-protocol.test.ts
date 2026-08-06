import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { USE_CASES, getCriticalUseCases } from "./use-case-matrix";

const root = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(root, "../..");

let projectFileIndex: string[] | null = null;

function buildProjectFileIndex(): string[] {
  if (projectFileIndex) return projectFileIndex;
  const out: string[] = [];
  const skipDirs = new Set(["node_modules", ".next", ".git", "dist", "build"]);

  function walk(dir: string, base = ""): void {
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const ent of entries) {
      if (skipDirs.has(ent.name)) continue;
      const rel = base ? `${base}/${ent.name}` : ent.name;
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) walk(full, rel);
      else out.push(rel.replace(/\\/g, "/"));
    }
  }

  walk(projectRoot);
  projectFileIndex = out;
  return out;
}

function globExists(pattern: string): boolean {
  const normalized = pattern.replace(/\\/g, "/");

  if (!normalized.includes("*")) {
    return fs.existsSync(path.join(projectRoot, normalized));
  }

  const regex = new RegExp(
    "^" +
      normalized
        .replace(/\[/g, "\\[")
        .replace(/\]/g, "\\]")
        .replace(/\*\*/g, "§GLOBSTAR§")
        .replace(/\*/g, "[^/]*")
        .replace(/§GLOBSTAR§/g, ".*") +
      "$"
  );

  return buildProjectFileIndex().some((rel) => regex.test(rel));
}

function useCaseHasCoverage(uc: (typeof USE_CASES)[number]): boolean {
  if (uc.testPatterns.length === 0) return false;
  return uc.testPatterns.some((p) => globExists(p));
}

describe("Protocolo de regressão — matriz de casos de uso", () => {
  it("define 58 casos de uso funcionais", () => {
    expect(USE_CASES.length).toBeGreaterThanOrEqual(58);
    const ids = new Set(USE_CASES.map((uc) => uc.id));
    expect(ids.size).toBe(USE_CASES.length);
  });

  it("casos críticos têm cobertura de teste mapeada", () => {
    const critical = getCriticalUseCases();
    const uncovered = critical.filter((uc) => !useCaseHasCoverage(uc));

    expect(
      uncovered.map((uc) => `${uc.id}: ${uc.journey}`),
      `Casos críticos sem teste: ${uncovered.length}/${critical.length}`
    ).toEqual([]);
  }, 15_000);

  it("≥70% dos casos de uso têm pelo menos um teste", () => {
    const covered = USE_CASES.filter(useCaseHasCoverage).length;
    const ratio = covered / USE_CASES.length;
    expect(ratio).toBeGreaterThanOrEqual(0.7);
  }, 15_000);
});

describe("Protocolo de regressão — inventário de APIs", () => {
  const apiRoot = path.join(projectRoot, "src/app/api");

  function walk(dir: string, base = ""): string[] {
    const out: string[] = [];
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const rel = base ? `${base}/${ent.name}` : ent.name;
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) out.push(...walk(full, rel));
      else if (ent.name === "route.ts") out.push(rel.replace(/\\/g, "/"));
    }
    return out;
  }

  it("≥100% das rotas têm route.test.ts co-located", () => {
    const routes = walk(apiRoot);
    const withTest = routes.filter((rel) => {
      const testPath = path.join(apiRoot, rel.replace(/route\.ts$/, "route.test.ts"));
      return fs.existsSync(testPath);
    });
    const missing = routes.filter((rel) => {
      const testPath = path.join(apiRoot, rel.replace(/route\.ts$/, "route.test.ts"));
      return !fs.existsSync(testPath);
    });
    expect(
      missing.map((r) => r.replace(/\/route\.ts$/, "")),
      `Rotas sem teste: ${missing.length}/${routes.length}`
    ).toEqual([]);
    expect(withTest.length / routes.length).toBe(1);
  });

  it("guard-coverage test existe", () => {
    expect(fs.existsSync(path.join(apiRoot, "guard-coverage.test.ts"))).toBe(true);
  });
});
