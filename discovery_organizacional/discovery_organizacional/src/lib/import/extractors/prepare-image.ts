/**
 * Prepara buffer de imagem para envio ao agente de visão.
 * Redimensiona via sharp se dimensão > 4096px; converte WEBP → PNG.
 */
import sharp from "sharp";

export const VISION_IMAGE_MIME_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
]);

const MAX_DIMENSION = 4096;

export async function prepareImageForVision(
  buffer: Buffer,
  mimeType: string
): Promise<{ buffer: Buffer; mimeType: string }> {
  const normalized = mimeType.toLowerCase();
  if (!VISION_IMAGE_MIME_TYPES.has(normalized)) {
    throw new Error(
      `Tipo de imagem não suportado (${mimeType}). Use PNG, JPEG ou WEBP.`
    );
  }

  const metadata = await sharp(buffer).metadata();
  const width = metadata.width ?? 0;
  const height = metadata.height ?? 0;
  const maxDim = Math.max(width, height);

  let pipeline = sharp(buffer);
  if (maxDim > MAX_DIMENSION) {
    const scale = MAX_DIMENSION / maxDim;
    pipeline = sharp(buffer).resize(
      Math.round(width * scale),
      Math.round(height * scale),
      { fit: "inside", withoutEnlargement: true }
    );
  }

  if (normalized === "image/webp") {
    const outBuffer = await pipeline.png().toBuffer();
    return { buffer: outBuffer, mimeType: "image/png" };
  }

  const outputMime = normalized === "image/jpg" ? "image/jpeg" : normalized;
  const outBuffer = await pipeline.toBuffer();
  return { buffer: outBuffer, mimeType: outputMime };
}
