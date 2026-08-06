import { afterEach, describe, expect, it } from "vitest";
import { getPresignExpiresSeconds } from "./s3-env";

describe("getPresignExpiresSeconds", () => {
  const original = process.env.S3_PRESIGN_EXPIRES_SECONDS;

  afterEach(() => {
    if (original === undefined) {
      delete process.env.S3_PRESIGN_EXPIRES_SECONDS;
    } else {
      process.env.S3_PRESIGN_EXPIRES_SECONDS = original;
    }
  });

  it("retorna 900 quando env ausente", () => {
    delete process.env.S3_PRESIGN_EXPIRES_SECONDS;
    expect(getPresignExpiresSeconds()).toBe(900);
  });

  it("parseia valor válido", () => {
    process.env.S3_PRESIGN_EXPIRES_SECONDS = "1800";
    expect(getPresignExpiresSeconds()).toBe(1800);
  });

  it("fallback para 900 quando valor inválido ou abaixo do mínimo", () => {
    process.env.S3_PRESIGN_EXPIRES_SECONDS = "30";
    expect(getPresignExpiresSeconds()).toBe(900);

    process.env.S3_PRESIGN_EXPIRES_SECONDS = "abc";
    expect(getPresignExpiresSeconds()).toBe(900);
  });
});
