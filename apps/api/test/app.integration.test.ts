import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import { buildApp } from "../src/app.js";

describe("API HTTP integration", () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = await buildApp({ webOrigin: "https://repo-preview.example.test" });
  });

  afterAll(async () => {
    await app.close();
  });

  it("returns a healthy service response", async () => {
    const response = await app.inject({ method: "GET", url: "/health" });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      status: "ok",
      service: "repo-preview-api",
    });
  });

  it("sets baseline security headers", async () => {
    const response = await app.inject({ method: "GET", url: "/health" });

    expect(response.headers["x-content-type-options"]).toBe("nosniff");
    expect(response.headers["x-frame-options"]).toBe("SAMEORIGIN");
  });

  it("allows the configured web origin", async () => {
    const response = await app.inject({
      method: "OPTIONS",
      url: "/health",
      headers: {
        origin: "https://repo-preview.example.test",
        "access-control-request-method": "GET",
      },
    });

    expect(response.headers["access-control-allow-origin"]).toBe("https://repo-preview.example.test");
    expect(response.headers["access-control-allow-credentials"]).toBe("true");
  });

  it("does not expose unknown routes", async () => {
    const response = await app.inject({ method: "GET", url: "/not-a-route" });

    expect(response.statusCode).toBe(404);
  });
});
