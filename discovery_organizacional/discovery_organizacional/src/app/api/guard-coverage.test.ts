import { describe, expect, it, vi } from "vitest";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

vi.mock("next/server", () => ({
  NextRequest: class {},
  NextResponse: {
    json: (data: unknown, init?: { status?: number }) => ({
      status: init?.status ?? 200,
      async json() {
        return data;
      },
    }),
    next: () => ({}),
  },
}));

vi.mock("@/lib/db/auth", () => ({
  getSession: vi.fn(),
}));

import { isPublicApi } from "@/proxy";

const apiRoot = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  ".."
);

const PUBLIC_ROUTE_FILES = new Set([
  "auth/session/route.ts",
  "campaigns/by-slug/[slug]/route.ts",
  "miro/auth/callback/route.ts",
]);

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

function routePathToUrl(rel: string): string {
  const segs = rel.replace(/\/route\.ts$/, "").split("/");
  return `/api/${segs.map((s) => (s.startsWith("[") && s.endsWith("]") ? "x" : s)).join("/")}`;
}

function isProtectedHandler(rel: string, method: string, content: string): boolean {
  if (!content.includes(`export async function ${method}`)) return false;
  const url = routePathToUrl(rel);
  if (isPublicApi(method, url)) return false;
  if (rel === "processes/route.ts" && method === "POST") return false;
  if (PUBLIC_ROUTE_FILES.has(rel)) return false;
  return true;
}

describe("API guard coverage", () => {
  it("has requireAuth on at least 45 protected handlers", () => {
    const routes = walk(apiRoot);
    let protectedCount = 0;
    let guardedCount = 0;

    for (const rel of routes) {
      const content = fs.readFileSync(path.join(apiRoot, rel), "utf8");
      const methods = ["GET", "POST", "PUT", "PATCH", "DELETE"] as const;
      for (const method of methods) {
        if (!isProtectedHandler(rel, method, content)) continue;
        protectedCount++;
        if (content.includes("requireAuth")) guardedCount++;
      }
    }

    expect(protectedCount).toBeGreaterThanOrEqual(45);
    expect(guardedCount).toBeGreaterThanOrEqual(45);
  });
});
