import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/server", () => ({
  NextRequest: class {},
  NextResponse: {
    json: (data: unknown, init?: { status?: number }) => ({
      status: init?.status ?? 200,
      data,
    }),
  },
}));

vi.mock("@/lib/db/require-auth", () => ({
  AuthError: class AuthError extends Error {
    status: number;
    constructor(status: number, message: string) {
      super(message);
      this.status = status;
    }
  },
  requireAuth: vi.fn(),
}));

vi.mock("openai", () => ({
  default: class OpenAI {
    chat = {
      completions: {
        create: vi.fn().mockResolvedValue({
          choices: [{
            message: {
              content: JSON.stringify({
                steps: [],
                systems_detected: [],
                total_duration_seconds: 60,
                process_summary: "Resumo",
              }),
            },
          }],
        }),
      },
    };
  },
}));

import { requireAuth, AuthError } from "@/lib/db/require-auth";
import { POST } from "./route";

describe("POST /api/video-analysis", () => {
  const origKey = process.env.OPENAI_API_KEY;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.OPENAI_API_KEY = "test-key";
    vi.mocked(requireAuth).mockResolvedValue({ userId: "u1", role: "analista" } as never);
  });

  afterEach(() => {
    process.env.OPENAI_API_KEY = origKey;
  });

  it("401 sem auth", async () => {
    vi.mocked(requireAuth).mockRejectedValue(new AuthError(401, "Não autenticado"));
    const req = { formData: async () => new FormData() };
    const res = (await POST(req as never)) as { status: number };
    expect(res.status).toBe(401);
  });

  it("400 sem vídeo", async () => {
    const req = { formData: async () => new FormData() };
    const res = (await POST(req as never)) as { status: number };
    expect(res.status).toBe(400);
  });

  it("500 sem OPENAI_API_KEY", async () => {
    delete process.env.OPENAI_API_KEY;
    const fd = new FormData();
    fd.set("video", new File(["x"], "demo.webm", { type: "video/webm" }));
    const req = { formData: async () => fd };
    const res = (await POST(req as never)) as { status: number };
    expect(res.status).toBe(500);
  });

  it("200 analisa vídeo", async () => {
    const fd = new FormData();
    fd.set("video", new File(["x"], "demo.webm", { type: "video/webm" }));
    const req = { formData: async () => fd };
    const res = (await POST(req as never)) as { status: number; data: { analysis: { process_summary: string } } };
    expect(res.status).toBe(200);
    expect(res.data.analysis.process_summary).toBe("Resumo");
  });
});
