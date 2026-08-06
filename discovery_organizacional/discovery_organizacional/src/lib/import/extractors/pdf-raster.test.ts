import { beforeEach, describe, expect, it, vi } from "vitest";

const pdfMock = vi.fn();
const destroyMock = vi.fn();
const getPageMock = vi.fn();

vi.mock("pdf-to-img", () => ({
  pdf: (...args: unknown[]) => pdfMock(...args),
}));

import { rasterizePdfFirstPage } from "./pdf-raster";

describe("rasterizePdfFirstPage", () => {
  beforeEach(() => {
    pdfMock.mockReset();
    destroyMock.mockReset();
    getPageMock.mockReset();
    getPageMock.mockResolvedValue(Buffer.from("png-bytes"));
    pdfMock.mockResolvedValue({
      length: 3,
      getPage: getPageMock,
      destroy: destroyMock,
    });
  });

  it("retorna png e pageCount da página 1 com scale 3", async () => {
    const buffer = Buffer.from("fake-pdf");
    const result = await rasterizePdfFirstPage(buffer);

    expect(result.png).toEqual(Buffer.from("png-bytes"));
    expect(result.pageCount).toBe(3);
    expect(pdfMock).toHaveBeenCalledWith(
      expect.stringMatching(/^data:application\/pdf;base64,/),
      expect.objectContaining({ scale: 3 })
    );
    expect(getPageMock).toHaveBeenCalledWith(1);
    expect(destroyMock).toHaveBeenCalled();
  });

  it("chama destroy mesmo quando getPage falha", async () => {
    getPageMock.mockRejectedValue(new Error("falha ao rasterizar página"));
    const buffer = Buffer.from("fake-pdf");

    await expect(rasterizePdfFirstPage(buffer)).rejects.toThrow(
      "falha ao rasterizar página"
    );
    expect(destroyMock).toHaveBeenCalled();
  });
});
