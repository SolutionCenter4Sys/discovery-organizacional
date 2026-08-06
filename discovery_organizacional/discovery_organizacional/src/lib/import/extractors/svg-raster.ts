import sharp from "sharp";

export async function rasterizeSvgToPng(svgBuffer: Buffer): Promise<Buffer> {
  if (!svgBuffer || svgBuffer.length === 0) {
    throw new Error("Buffer SVG vazio.");
  }

  const meta = await sharp(svgBuffer).metadata();
  const baseDensity = 72;
  const targetWidth = meta.width ? Math.min(meta.width * 3, 4096) : 2400;
  let density = baseDensity;
  if (meta.width && meta.width > 0) {
    density = Math.min(2400, (baseDensity * targetWidth) / meta.width);
  }

  return sharp(svgBuffer, { density, failOn: "warning" })
    .png()
    .toBuffer();
}
