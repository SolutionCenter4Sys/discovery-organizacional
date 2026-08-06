import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db/pool", () => ({
  pool: { query: vi.fn() },
}));

import { GET } from "./route";
import { pool } from "@/lib/db/pool";

describe("GET /api/health", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("retorna 200 quando o banco responde", async () => {
    vi.mocked(pool.query).mockResolvedValue({ rows: [] } as never);
    const res = await GET();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.status).toBe("ok");
    expect(body.db).toBe("up");
  });

  it("retorna 503 quando o banco falha", async () => {
    vi.mocked(pool.query).mockRejectedValue(new Error("ECONNREFUSED"));
    const res = await GET();
    expect(res.status).toBe(503);
    const body = await res.json();
    expect(body.db).toBe("down");
  });
});
