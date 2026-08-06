/**
 * Rasterização PDF → PNG (página 1, scale 3) via pdf-to-img.
 * Caminho visual — isolado do pipeline de texto legado (D-04, D-07).
 */
import { pdf } from "pdf-to-img";

export async function rasterizePdfFirstPage(
  buffer: Buffer,
  scale = 3
): Promise<{ png: Buffer; pageCount: number }> {
  const dataUrl = `data:application/pdf;base64,${buffer.toString("base64")}`;
  const doc = await pdf(dataUrl, { scale });
  try {
    const pageCount = doc.length;
    const png = await doc.getPage(1);
    return { png, pageCount };
  } finally {
    doc.destroy();
  }
}
