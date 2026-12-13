import { describe, expect, it, vi } from "vitest";
import { allowRequest } from "./request-guard";

describe("database-backed rate limiter", () => {
  it("allows requests only when the atomic database function returns true", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: true, error: null });
    const client = { rpc };
    await expect(allowRequest(client, "preview", 5, 60_000)).resolves.toBe(true);
    expect(rpc).toHaveBeenCalledWith("consume_rate_limit", {
      p_bucket: "preview",
      p_limit: 5,
      p_window_seconds: 60,
    });
  });

  it("rejects when the limit is exceeded", async () => {
    const client = { rpc: vi.fn().mockResolvedValue({ data: false, error: null }) };
    await expect(allowRequest(client, "import", 5, 60_000)).resolves.toBe(false);
  });

  it("fails closed when the database function is unavailable", async () => {
    const client = { rpc: vi.fn().mockResolvedValue({ data: null, error: new Error("database unavailable") }) };
    await expect(allowRequest(client, "terminal", 30, 60_000)).resolves.toBe(false);
  });
});
