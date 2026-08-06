import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db/pool", () => ({
  pool: { query: vi.fn() },
}));

vi.mock("@/lib/agents/openai-client", () => ({
  getOpenAI: vi.fn(),
}));

import { pool } from "@/lib/db/pool";
import { getOpenAI } from "@/lib/agents/openai-client";
import { upsertServiceEmbedding } from "./embed-service";

const mockedQuery = vi.mocked(pool.query);

describe("upsertServiceEmbedding", () => {
  beforeEach(() => {
    mockedQuery.mockReset();
    vi.mocked(getOpenAI).mockReset();
    delete process.env.OPENAI_API_KEY;
  });

  it("não lança quando OPENAI_API_KEY ausente", async () => {
    const result = await upsertServiceEmbedding({
      organizationId: "org",
      serviceId: "svc",
      text: "doc",
      contentHash: "abc",
    });
    expect(result.ok).toBe(false);
    expect(result.skipped).toBe(true);
    expect(getOpenAI).not.toHaveBeenCalled();
  });

  it("pula embed se content_hash igual", async () => {
    process.env.OPENAI_API_KEY = "sk-test";
    mockedQuery.mockResolvedValueOnce({
      rows: [{ content_hash: "same" }],
      rowCount: 1,
    } as never);

    const result = await upsertServiceEmbedding({
      organizationId: "org",
      serviceId: "svc",
      text: "doc",
      contentHash: "same",
    });
    expect(result).toEqual({ ok: true, skipped: true });
    expect(getOpenAI).not.toHaveBeenCalled();
  });
});
