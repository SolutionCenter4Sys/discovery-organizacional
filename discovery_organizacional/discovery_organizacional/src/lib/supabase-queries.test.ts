import { beforeEach, describe, expect, it, vi } from "vitest";

const mockFetch = vi.fn();
vi.stubGlobal("fetch", mockFetch);

describe("triggerAutomationPrefill", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.resetModules();
  });

  it("POSTs automation-prefill with credentials and returns savedCount", async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      json: async () => ({
        answers: [],
        coveragePercent: 0,
        skippedQuestions: [],
        savedCount: 3,
        savedQuestions: [8, 9, 10],
      }),
    });

    const mod = await import("./supabase-queries");
    expect(mod.triggerAutomationPrefill).toBeTypeOf("function");

    const result = await mod.triggerAutomationPrefill("proc-1");
    expect(result.savedCount).toBe(3);
    expect(mockFetch).toHaveBeenCalledWith(
      "/api/processes/proc-1/automation-prefill",
      expect.objectContaining({
        method: "POST",
        credentials: "include",
        headers: expect.objectContaining({
          "Content-Type": "application/json",
        }),
      })
    );
  });
});

describe("getProcessStageHistory", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.resetModules();
  });

  it("exports getProcessStageHistory and GETs stage history", async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      json: async () => [
        {
          id: "h1",
          process_id: "proc-1",
          from_stage: "created",
          to_stage: "mapped",
          changed_at: "2026-01-01T00:00:00.000Z",
        },
      ],
    });

    const mod = await import("./supabase-queries");
    expect(mod.getProcessStageHistory).toBeTypeOf("function");

    const history = await mod.getProcessStageHistory("proc-1");
    expect(history).toHaveLength(1);
    expect(mockFetch).toHaveBeenCalledWith(
      "/api/processes/proc-1/stage",
      expect.objectContaining({ credentials: "include" })
    );
  });
});
