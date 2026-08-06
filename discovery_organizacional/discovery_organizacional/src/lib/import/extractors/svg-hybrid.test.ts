import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ImportGraph } from "../types";

vi.mock("cheerio", () => ({
  load: (wrapped: string) => {
    const inner = wrapped.replace(/^<div>/, "").replace(/<\/div>$/, "");
    const text = inner
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    return () => ({
      text: () => text,
    });
  },
}));

vi.mock("./image-vision", () => ({
  extractGraphFromImage: vi.fn(),
}));

vi.mock("./svg-raster", () => ({
  rasterizeSvgToPng: vi.fn(async () => Buffer.from("png")),
}));

import { extractGraphFromImage } from "./image-vision";
import { FALLBACK_WARNING, extractSvgGraph } from "./svg-hybrid";

const fixture = (name: string) =>
  readFileSync(join(__dirname, "../__fixtures__/svg", name));

const visionMockGraph: ImportGraph = {
  nodes: [
    { id: "v-1", label: "Vision A", shape: "rectangle" },
    { id: "v-2", label: "Vision B", shape: "ellipse" },
  ],
  edges: [{ id: "ve-1", source: "v-1", target: "v-2" }],
  method: "vision",
  warnings: [],
};

describe("extractSvgGraph", () => {
  beforeEach(() => {
    vi.mocked(extractGraphFromImage).mockReset();
  });

  it("diagram-format-basic usa parser sem fallback", async () => {
    const result = await extractSvgGraph(fixture("diagram-format-basic.svg"));
    expect(result.ok).toBe(true);
    expect(result.graph?.method).toBe("svg-parser");
    expect(extractGraphFromImage).not.toHaveBeenCalled();
  });

  it("no-markers-decor aciona fallback vision", async () => {
    vi.mocked(extractGraphFromImage).mockResolvedValue({
      ok: true,
      graph: { ...visionMockGraph },
    });

    const result = await extractSvgGraph(fixture("no-markers-decor.svg"));
    expect(result.ok).toBe(true);
    expect(result.graph?.method).toBe("vision");
    expect(extractGraphFromImage).toHaveBeenCalledTimes(1);
    expect(extractGraphFromImage).toHaveBeenCalledWith(
      expect.any(Buffer),
      "image/png",
      undefined
    );
    expect(result.graph?.nodes.map((n) => n.id)).toEqual(["v-1", "v-2"]);
    expect(
      result.graph?.warnings?.some((w) => w.includes("fallback"))
    ).toBe(true);
    expect(result.graph?.warnings).toContain(FALLBACK_WARNING);
  });

  it("falha vision retorna ok false", async () => {
    vi.mocked(extractGraphFromImage).mockResolvedValue({
      ok: false,
      error: "Falha mock",
    });

    const result = await extractSvgGraph(fixture("no-markers-decor.svg"));
    expect(result.ok).toBe(false);
    expect(result.error).toBeTruthy();
  });
});
