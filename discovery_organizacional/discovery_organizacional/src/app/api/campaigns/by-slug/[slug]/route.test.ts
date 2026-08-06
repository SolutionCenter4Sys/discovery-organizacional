import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/server", () => {
  class MockNextRequest {
    nextUrl: URL;

    constructor(url: string) {
      this.nextUrl = new URL(url);
    }
  }

  class MockNextResponse {
    status: number;
    private data: unknown;

    constructor(data: unknown, init?: { status?: number }) {
      this.data = data;
      this.status = init?.status ?? 200;
    }

    static json(data: unknown, init?: { status?: number }) {
      return new MockNextResponse(data, init);
    }

    async json() {
      return this.data;
    }
  }

  return { NextRequest: MockNextRequest, NextResponse: MockNextResponse };
});

vi.mock("@/lib/db/queries", () => ({
  getCampaignBySlug: vi.fn(),
}));

import { NextRequest } from "next/server";
import { GET } from "./route";
import { getCampaignBySlug } from "@/lib/db/queries";

const mockedGetCampaignBySlug = vi.mocked(getCampaignBySlug);

describe("GET /api/campaigns/by-slug/[slug]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 200 without session cookie when campaign exists", async () => {
    mockedGetCampaignBySlug.mockResolvedValue({
      id: "camp-1",
      name: "Test Campaign",
      slug: "test-slug",
      area: "Financeiro",
      mode: "quick",
      description: null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });

    const req = new NextRequest("http://localhost/api/campaigns/by-slug/test-slug");
    const res = await GET(req, {
      params: Promise.resolve({ slug: "test-slug" }),
    });

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.slug).toBe("test-slug");
    expect(mockedGetCampaignBySlug).toHaveBeenCalledWith("test-slug");
  });
});
