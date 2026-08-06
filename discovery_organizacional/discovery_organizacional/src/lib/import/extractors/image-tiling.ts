/**
 * Divide imagens grandes em tiles sobrepostos para extração visual por partes.
 */
import sharp from "sharp";

export const TILE_SIZE = 2048;
export const TILE_OVERLAP_RATIO = 0.1;

export interface TileRegion {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ImageTile {
  index: number;
  buffer: Buffer;
  mimeType: string;
  region: TileRegion;
}

/**
 * Divide buffer em tiles quando dimensão excede TILE_SIZE.
 * Retorna tile único quando a imagem já cabe em uma passagem.
 */
export async function splitImageIntoTiles(
  buffer: Buffer,
  mimeType: string
): Promise<ImageTile[]> {
  const meta = await sharp(buffer).metadata();
  const width = meta.width ?? 0;
  const height = meta.height ?? 0;

  if (width === 0 || height === 0) {
    return [];
  }

  if (width <= TILE_SIZE && height <= TILE_SIZE) {
    return [
      {
        index: 0,
        buffer,
        mimeType,
        region: { x: 0, y: 0, width, height },
      },
    ];
  }

  const overlap = Math.round(TILE_SIZE * TILE_OVERLAP_RATIO);
  const stepX = TILE_SIZE - overlap;
  const stepY = TILE_SIZE - overlap;
  const tiles: ImageTile[] = [];
  let index = 0;

  for (let y = 0; y < height; y += stepY) {
    const extractHeight = Math.min(TILE_SIZE, height - y);

    for (let x = 0; x < width; x += stepX) {
      const extractWidth = Math.min(TILE_SIZE, width - x);

      const tileBuffer = await sharp(buffer)
        .extract({ left: x, top: y, width: extractWidth, height: extractHeight })
        .png()
        .toBuffer();

      tiles.push({
        index,
        buffer: tileBuffer,
        mimeType: "image/png",
        region: { x, y, width: extractWidth, height: extractHeight },
      });
      index += 1;

      if (x + extractWidth >= width) break;
    }

    if (y + extractHeight >= height) break;
  }

  return tiles;
}
