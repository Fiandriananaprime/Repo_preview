import { describe, expect, it, vi } from "vitest";

vi.mock("@vercel/sandbox", () => ({ Sandbox: {} }));

import { describeSandboxError, ensureSandboxRoot, extendSandboxTimeout, previewNetworkPolicy, SANDBOX_TIMEOUT_MS } from "./sandbox";

type Extendable = Parameters<typeof extendSandboxTimeout>[0];

function sandboxWith(extend: (duration: number) => Promise<void>) {
  return { extendTimeout: extend } as unknown as Extendable;
}

describe("extendSandboxTimeout", () => {
  it("extends the session when the plan allows it", async () => {
    const calls: number[] = [];
    const sandbox = sandboxWith(async (duration) => {
      calls.push(duration);
    });

    await expect(extendSandboxTimeout(sandbox)).resolves.toBe(true);
    expect(calls).toEqual([SANDBOX_TIMEOUT_MS]);
  });

  it("retries with a smaller extension when the maximum runtime is reached", async () => {
    const calls: number[] = [];
    const sandbox = sandboxWith(async (duration) => {
      calls.push(duration);
      if (duration > 10 * 60 * 1000) {
        throw new Error("Status code 400 is not ok: Failed to extend timeout: extension would exceed maximum execution timeout");
      }
    });

    await expect(extendSandboxTimeout(sandbox)).resolves.toBe(true);
    expect(calls).toEqual([SANDBOX_TIMEOUT_MS, 10 * 60 * 1000]);
  });

  it("creates the work directory from the root, not from a missing directory", async () => {
    const calls: { cmd: string; cwd?: string }[] = [];
    const sandbox = {
      runCommand: async ({ cmd, cwd }: { cmd: string; cwd?: string }) => {
        calls.push({ cmd, cwd });
        return { exitCode: 0 };
      },
    } as unknown as Extendable;

    await expect(ensureSandboxRoot(sandbox)).resolves.toBe(true);
    expect(calls).toEqual([{ cmd: "mkdir", cwd: "/" }]);
  });

  it("allows runtime network access by default", () => {
    vi.stubEnv("PREVIEW_NETWORK_POLICY", "");
    expect(previewNetworkPolicy()).toBe("allow-all");
    vi.unstubAllEnvs();
  });

  it("keeps a strict policy when it is configured", () => {
    vi.stubEnv("PREVIEW_NETWORK_POLICY", "deny-all");
    expect(previewNetworkPolicy()).toBe("deny-all");
    vi.unstubAllEnvs();
  });

  it("does not fail the request when every extension is refused", async () => {
    const sandbox = sandboxWith(async () => {
      throw new Error("Sandbox stopped");
    });

    await expect(extendSandboxTimeout(sandbox)).resolves.toBe(false);
  });
});

describe("describeSandboxError", () => {
  it("keeps the API reason for an unknown failure", () => {
    expect(describeSandboxError(new Error("Status code 500 is not ok"))).toContain("Status code 500 is not ok");
  });

  it("explains a plan limit", () => {
    expect(describeSandboxError(new Error("You have reached the maximum number of sandboxes"))).toContain("limit reached");
  });

  it("explains an existing sandbox name", () => {
    expect(describeSandboxError(new Error("Sandbox name already exists"))).toContain("already exists");
  });

  it("explains a full snapshot storage", () => {
    const message = describeSandboxError(new Error("Status code 402 is not ok: Hobby plan usage limit exceeded for Snapshots Storage"));
    expect(message).toContain("Snapshots Storage is full");
    expect(message).toContain("Delete unused Sandboxes in the Vercel dashboard");
  });

  it("keeps the generic hint when the error is empty", () => {
    expect(describeSandboxError(undefined)).toContain("Check the Vercel Sandbox configuration");
  });
});
