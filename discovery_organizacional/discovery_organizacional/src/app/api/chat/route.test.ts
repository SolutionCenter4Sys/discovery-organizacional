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
  default: vi.fn().mockImplementation(() => ({
    chat: {
      completions: {
        create: vi.fn().mockResolvedValue({
          choices: [{ message: { content: "Resposta do assistente" } }],
        }),
      },
    },
  })),
}));

import { requireAuth, AuthError } from "@/lib/db/require-auth";
import { POST } from "./route";

describe("POST /api/chat", () => {
  const originalKey = process.env.OPENAI_API_KEY;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.OPENAI_API_KEY = "sk-test-key";
    vi.mocked(requireAuth).mockResolvedValue(undefined);
  });

  afterEach(() => {
    process.env.OPENAI_API_KEY = originalKey;
  });

  it("retorna 401 sem autenticação", async () => {
    vi.mocked(requireAuth).mockRejectedValue(new AuthError(401, "Não autenticado"));
    const req = { json: async () => ({ messages: [{ role: "user", content: "oi" }] }) } as never;
    const res = (await POST(req)) as { status: number };
    expect(res.status).toBe(401);
  });

  it("retorna 500 sem OPENAI_API_KEY", async () => {
    delete process.env.OPENAI_API_KEY;
    const req = { json: async () => ({ messages: [{ role: "user", content: "oi" }] }) } as never;
    const res = (await POST(req)) as { status: number; data: { error: string } };
    expect(res.status).toBe(500);
    expect(res.data.error).toContain("OpenAI");
  });

  it("retorna resposta do assistente em modo quick", async () => {
    const req = {
      json: async () => ({
        mode: "quick",
        messages: [{ role: "user", content: "Descreva o processo" }],
      }),
    } as never;
    const res = (await POST(req)) as { status: number; data: { message: string } };
    expect(res.status).toBe(200);
    expect(res.data.message).toContain("assist");
  });
});
