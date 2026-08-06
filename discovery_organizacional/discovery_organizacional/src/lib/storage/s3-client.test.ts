import { beforeEach, describe, expect, it, vi } from "vitest";

const mockSend = vi.fn();
const mockGetSignedUrl = vi.fn();

vi.mock("@aws-sdk/client-s3", () => ({
  S3Client: vi.fn().mockImplementation(() => ({ send: mockSend })),
  PutObjectCommand: vi.fn().mockImplementation((input) => ({ input, _type: "Put" })),
  GetObjectCommand: vi.fn().mockImplementation((input) => ({ input, _type: "Get" })),
  HeadBucketCommand: vi.fn().mockImplementation((input) => ({ input, _type: "Head" })),
  CreateBucketCommand: vi.fn().mockImplementation((input) => ({ input, _type: "Create" })),
  DeleteObjectCommand: vi.fn().mockImplementation((input) => ({ input, _type: "Delete" })),
}));

vi.mock("@aws-sdk/s3-request-presigner", () => ({
  getSignedUrl: (...args: unknown[]) => mockGetSignedUrl(...args),
}));

vi.mock("@/lib/storage/s3-env", () => ({
  getS3Config: () => ({
    endpoint: "http://localhost:9000",
    bucket: "orchestra-documents",
    accessKey: "key",
    secretKey: "secret",
  }),
}));

import {
  buildFileKey,
  getPresignedDownloadUrl,
  resetS3ClientForTests,
  uploadObject,
} from "./s3-client";

describe("buildFileKey", () => {
  it("retorna key com prefixo processes/{processId}/", () => {
    const key = buildFileKey("proc-123", "relatorio.pdf");
    expect(key.startsWith("processes/proc-123/")).toBe(true);
    expect(key.endsWith("-relatorio.pdf")).toBe(true);
  });

  it("sanitiza caracteres inválidos no fileName", () => {
    const key = buildFileKey("proc-1", "arquivo com espaços!.pdf");
    expect(key).toMatch(/processes\/proc-1\/[a-f0-9-]+-arquivo_com_espa_os_.pdf$/);
  });

  it("sanitiza processId removendo barras e caracteres inválidos", () => {
    const key = buildFileKey("proc/evil", "doc.pdf");
    expect(key.startsWith("processes/procevil/")).toBe(true);
  });
});

describe("uploadObject", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetS3ClientForTests();
    mockSend.mockResolvedValue({});
  });

  it("envia PutObjectCommand com ContentType e retorna key", async () => {
    const buffer = Buffer.from("%PDF-1.4");
    const key = "processes/p1/uuid-doc.pdf";

    const result = await uploadObject({
      key,
      buffer,
      contentType: "application/pdf",
    });

    expect(result).toBe(key);
    expect(mockSend).toHaveBeenCalled();
    const putCall = mockSend.mock.calls.find((c) => c[0]?._type === "Put");
    expect(putCall?.[0]?.input?.ContentType).toBe("application/pdf");
  });
});

describe("getPresignedDownloadUrl", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetS3ClientForTests();
    mockGetSignedUrl.mockResolvedValue("https://minio.local/presigned");
  });

  it("retorna URL não vazia para key existente", async () => {
    const url = await getPresignedDownloadUrl("processes/p1/doc.pdf");
    expect(url).toBeTruthy();
    expect(typeof url).toBe("string");
    expect(mockGetSignedUrl).toHaveBeenCalled();
  });
});

describe("S3Client config", () => {
  beforeEach(() => {
    resetS3ClientForTests();
  });

  it("usa forcePathStyle via S3Client constructor", async () => {
    const { S3Client } = await import("@aws-sdk/client-s3");
    resetS3ClientForTests();
    mockSend.mockResolvedValue({});
    await uploadObject({
      key: "k",
      buffer: Buffer.from("x"),
      contentType: "text/plain",
    });
    expect(S3Client).toHaveBeenCalledWith(
      expect.objectContaining({
        forcePathStyle: true,
        endpoint: "http://localhost:9000",
      })
    );
  });
});
