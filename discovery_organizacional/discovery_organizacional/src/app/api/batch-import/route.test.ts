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

vi.mock("@/lib/db/pool", () => ({ pool: { query: vi.fn() } }));
vi.mock("@/lib/batch-import-prompt", () => ({ buildBatchImportPrompt: vi.fn(() => "prompt") }));
vi.mock("@/lib/questions", () => ({ QUESTIONS: [] }));
vi.mock("openai", () => ({
  default: class OpenAI {
    chat = {
      completions: {
        create: vi.fn().mockResolvedValue({
          choices: [{ message: { content: JSON.stringify({ process_name: "Importado", responses: [] }) } }],
        }),
      },
    };
  },
}));

import { requireAuth, AuthError } from "@/lib/db/require-auth";
import { pool } from "@/lib/db/pool";
import { POST } from "./route";

describe("POST /api/batch-import", () => {
  const origKey = process.env.OPENAI_API_KEY;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.OPENAI_API_KEY = "test-key";
    vi.mocked(requireAuth).mockResolvedValue({ userId: "u1", role: "analista" } as never);
    vi.mocked(pool.query).mockResolvedValue({ rows: [{ id: "p-new" }] } as never);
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

  it("400 sem campaign_id", async () => {
    const fd = new FormData();
    fd.append("files", new File(["texto"], "doc.txt", { type: "text/plain" }));
    const res = (await POST({ formData: async () => fd } as never)) as { status: number };
    expect(res.status).toBe(400);
  });

  it("400 sem arquivos", async () => {
    const fd = new FormData();
    fd.set("campaign_id", "camp-1");
    const res = (await POST({ formData: async () => fd } as never)) as { status: number };
    expect(res.status).toBe(400);
  });

  it("500 sem OPENAI_API_KEY", async () => {
    delete process.env.OPENAI_API_KEY;
    const fd = new FormData();
    fd.set("campaign_id", "camp-1");
    fd.append("files", new File(["texto processo"], "doc.txt", { type: "text/plain" }));
    const res = (await POST({ formData: async () => fd } as never)) as { status: number };
    expect(res.status).toBe(500);
  });
});
