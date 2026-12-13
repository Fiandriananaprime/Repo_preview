import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockedCreateClient } = vi.hoisted(() => ({
  mockedCreateClient: vi.fn(),
}));

vi.mock("@supabase/supabase-js", () => ({
  createClient: mockedCreateClient,
}));

import { allowRequest } from "./request-guard";

describe("database-backed rate limiter", () => {
  beforeEach(() => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "test-service-role-key";
    mockedCreateClient.mockReset();
  });

  it("uses a server-side service client and allows when the atomic RPC returns true", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: true, error: null });
    mockedCreateClient.mockReturnValue({ rpc });

    await expect(allowRequest("0b8c5a93-8dd3-4e2a-9d29-bd8f59a3e9a2", "preview", 5, 60_000)).resolves.toBe(true);
    expect(mockedCreateClient).toHaveBeenCalledWith(
      "https://example.supabase.co",
      "test-service-role-key",
      expect.objectContaining({ auth: expect.objectContaining({ persistSession: false }) }),
    );
    expect(rpc).toHaveBeenCalledWith("consume_rate_limit", {
      p_user_id: "0b8c5a93-8dd3-4e2a-9d29-bd8f59a3e9a2",
      p_bucket: "preview",
      p_limit: 5,
      p_window_seconds: 60,
    });
  });

  it("rejects when the limit is exceeded", async () => {
    mockedCreateClient.mockReturnValue({
      rpc: vi.fn().mockResolvedValue({ data: false, error: null }),
    });
    await expect(allowRequest("0b8c5a93-8dd3-4e2a-9d29-bd8f59a3e9a2", "import", 5, 60_000)).resolves.toBe(false);
  });

  it("fails closed when the database function is unavailable", async () => {
    mockedCreateClient.mockReturnValue({
      rpc: vi.fn().mockResolvedValue({ data: null, error: new Error("database unavailable") }),
    });
    await expect(allowRequest("0b8c5a93-8dd3-4e2a-9d29-bd8f59a3e9a2", "terminal", 30, 60_000)).resolves.toBe(false);
  });

  it("fails closed when the server-only Supabase key is absent", async () => {
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    await expect(allowRequest("0b8c5a93-8dd3-4e2a-9d29-bd8f59a3e9a2", "terminal", 30, 60_000)).resolves.toBe(false);
    expect(mockedCreateClient).not.toHaveBeenCalled();
  });

  it("rejects invalid user identifiers", async () => {
    await expect(allowRequest("not-a-user-id", "terminal", 30, 60_000)).resolves.toBe(false);
    expect(mockedCreateClient).not.toHaveBeenCalled();
  });
});
