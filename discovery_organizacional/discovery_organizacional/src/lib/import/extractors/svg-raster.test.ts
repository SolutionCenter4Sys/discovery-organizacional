import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("sharp", () => {
  const metadata = vi.fn(async () => ({ width: 800, height: 600 }));
  const toBuffer = vi.fn(async () => Buffer.from("png-bytes"));
  const png = vi.fn(() => ({ toBuffer }));
  const sharpFn = vi.fn(() => ({ metadata, png }));
  return { default: sharpFn };
});

import sharp from "sharp";
import { rasterizeSvgToPng } from "./svg-raster";

describe("rasterizeSvgToPng", () => {
  beforeEach(() => {
    vi.mocked(sharp).mockClear();
  });

  it("retorna buffer PNG e usa density calibrado", async () => {
    const svg = Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600"></svg>'
    );
    const out = await rasterizeSvgToPng(svg);
    expect(out.length).toBeGreaterThan(0);
    expect(sharp).toHaveBeenCalled();
    const secondCall = vi.mocked(sharp).mock.calls.find((c) => c[1]?.density);
    expect(secondCall?.[1]?.density).toBeGreaterThan(72);
  });

  it("rejeita buffer vazio", async () => {
    await expect(rasterizeSvgToPng(Buffer.alloc(0))).rejects.toThrow(
      "Buffer SVG vazio."
    );
  });
});
