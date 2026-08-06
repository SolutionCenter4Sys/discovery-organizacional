import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createHmac } from "crypto";

vi.mock("next/server", () => ({
  NextRequest: class {},
  NextResponse: {
    redirect: (url: URL | string) => ({
      status: 307,
      location: typeof url === "string" ? url : url.toString(),
    }),
  },
}));

vi.mock("@/lib/miro/feature", () => ({ isMiroFeatureEnabled: vi.fn() }));
vi.mock("@/lib/miro/oauth", () => ({
  exchangeCodeForToken: vi.fn(),
  persistMiroToken: vi.fn(),
}));

import { isMiroFeatureEnabled } from "@/lib/miro/feature";
import { exchangeCodeForToken, persistMiroToken } from "@/lib/miro/oauth";
import { GET } from "./route";

function makeState(userId: string, secret: string) {
  const sig = createHmac("sha256", secret).update(userId).digest("hex");
  return `${userId}.${sig}`;
}

describe("GET /api/miro/auth/callback", () => {
  const origSecret = process.env.SESSION_SECRET;
  const secret = "test-secret-with-at-least-32-chars";

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.SESSION_SECRET = secret;
    vi.mocked(isMiroFeatureEnabled).mockReturnValue(true);
    vi.mocked(exchangeCodeForToken).mockResolvedValue({ access_token: "tok" } as never);
    vi.mocked(persistMiroToken).mockResolvedValue(undefined);
  });

  afterEach(() => {
    process.env.SESSION_SECRET = origSecret;
  });

  it("redirect error disabled", async () => {
    vi.mocked(isMiroFeatureEnabled).mockReturnValue(false);
    const req = { url: "http://localhost:3000/api/miro/auth/callback?code=abc&state=x.y" };
    const res = (await GET(req as never)) as { status: number; location: string };
    expect(res.status).toBe(307);
    expect(res.location).toContain("error=disabled");
  });

  it("redirect missing_code", async () => {
    const req = { url: "http://localhost:3000/api/miro/auth/callback?state=x.y" };
    const res = (await GET(req as never)) as { status: number; location: string };
    expect(res.location).toContain("error=missing_code");
  });

  it("redirect invalid_state", async () => {
    const req = { url: "http://localhost:3000/api/miro/auth/callback?code=abc&state=bad" };
    const res = (await GET(req as never)) as { status: number; location: string };
    expect(res.location).toContain("error=invalid_state");
  });

  it("redirect ok=1 em sucesso", async () => {
    const state = makeState("u1", secret);
    const req = { url: `http://localhost:3000/api/miro/auth/callback?code=abc&state=${state}` };
    const res = (await GET(req as never)) as { status: number; location: string };
    expect(res.status).toBe(307);
    expect(res.location).toContain("ok=1");
    expect(persistMiroToken).toHaveBeenCalled();
  });

  it("redirect error em falha OAuth", async () => {
    vi.mocked(exchangeCodeForToken).mockRejectedValue(new Error("token failed"));
    const state = makeState("u1", secret);
    const req = { url: `http://localhost:3000/api/miro/auth/callback?code=abc&state=${state}` };
    const res = (await GET(req as never)) as { status: number; location: string };
    expect(res.location).toContain("error=");
  });
});
