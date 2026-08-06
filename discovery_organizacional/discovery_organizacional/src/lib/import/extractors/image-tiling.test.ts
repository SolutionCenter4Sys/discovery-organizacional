import { describe, expect, it, vi } from "vitest";

const extractMock = vi.fn(async () => Buffer.from("tile"));

vi.mock("sharp", () => ({
  default: vi.fn(() => ({
    metadata: vi.fn(async () => ({ width: 800, height: 600 })),
    extract: vi.fn(() => ({
      png: vi.fn(() => ({ toBuffer: extractMock })),
    })),
  })),
}));

import { splitImageIntoTiles, TILE_SIZE } from "./image-tiling";

describe("splitImageIntoTiles", () => {
  it("retorna tile único para imagem menor que TILE_SIZE", async () => {
    const buffer = Buffer.from("small-image");
    const tiles = await splitImageIntoTiles(buffer, "image/png");
    expect(tiles).toHaveLength(1);
    expect(tiles[0]?.region).toEqual({ x: 0, y: 0, width: 800, height: 600 });
  });

  it("expõe TILE_SIZE documentado", () => {
    expect(TILE_SIZE).toBe(2048);
  });
});
