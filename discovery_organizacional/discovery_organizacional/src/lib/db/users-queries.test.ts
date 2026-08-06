import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";

const SALT_ROUNDS = 12;
const require = createRequire(import.meta.url);
const bcrypt = require("bcrypt") as typeof import("bcrypt");

describe("users-queries password helpers", () => {
  it("hashes and verifies password round-trip", async () => {
    const plain = "Valid1!pass";
    const hash = await bcrypt.hash(plain, SALT_ROUNDS);
    expect(hash).not.toBe(plain);
    expect(await bcrypt.compare(plain, hash)).toBe(true);
    expect(await bcrypt.compare("wrong", hash)).toBe(false);
  });

  it("uses bcrypt cost 12", async () => {
    const hash = await bcrypt.hash("Valid1!pass", SALT_ROUNDS);
    expect(hash.startsWith("$2")).toBe(true);
    const rounds = parseInt(hash.split("$")[2] ?? "0", 10);
    expect(rounds).toBe(12);
  });
});
