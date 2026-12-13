import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import { buildApp } from "../src/app.js";

describe("API network smoke tests", () => {
  let app: FastifyInstance;
  let baseUrl: string;

  beforeAll(async () => {
    app = await buildApp({ webOrigin: "http://localhost:3000" });
    await app.listen({ host: "127.0.0.1", port: 0 });
    const address = app.server.address();

    if (!address || typeof address === "string") {
      throw new Error("The test server did not bind to a TCP port.");
    }

    baseUrl = `http://127.0.0.1:${address.port}`;
  });

  afterAll(async () => {
    await app.close();
  });

  it("serves the health endpoint over HTTP", async () => {
    const response = await fetch(`${baseUrl}/health`);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      status: "ok",
      service: "repo-preview-api",
    });
  });

  it("returns an HTTP 404 for unknown routes", async () => {
    const response = await fetch(`${baseUrl}/missing-route`);

    expect(response.status).toBe(404);
  });
});
