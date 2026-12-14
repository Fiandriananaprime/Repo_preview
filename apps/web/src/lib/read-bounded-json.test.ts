import { describe, expect, it } from "vitest";
import { readBoundedJson } from "./read-bounded-json";

describe("readBoundedJson", () => {
  it("parses a JSON request within the configured byte limit", async () => {
    const request = new Request("https://example.test/api", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ok: true }),
    });

    await expect(readBoundedJson<{ ok: boolean }>(request, 100))
      .resolves.toEqual({ ok: true, data: { ok: true } });
  });

  it("accepts a request with a numeric content-length header under the limit", async () => {
    const request = new Request("https://example.test/api", {
      method: "POST",
      headers: { "content-type": "application/json", "content-length": "2" },
      body: "{}",
    });

    await expect(readBoundedJson(request, 100))
      .resolves.toEqual({ ok: true, data: {} });
  });

  it("rejects a request whose declared content length exceeds the limit", async () => {
    const request = new Request("https://example.test/api", {
      method: "POST",
      headers: { "content-length": "101" },
      body: "{}",
    });

    await expect(readBoundedJson(request, 100))
      .resolves.toEqual({ ok: false, reason: "too_large" });
  });

  it("rejects oversized streamed bodies even without content-length", async () => {
    const request = new Request("https://example.test/api", {
      method: "POST",
      body: "x".repeat(101),
    });

    await expect(readBoundedJson(request, 100))
      .resolves.toEqual({ ok: false, reason: "too_large" });
  });

  it("rejects malformed JSON", async () => {
    const request = new Request("https://example.test/api", {
      method: "POST",
      body: "{",
    });

    await expect(readBoundedJson(request, 100))
      .resolves.toEqual({ ok: false, reason: "invalid" });
  });
});
