import { describe, expect, it } from "vitest";
import { detectNodeRuntime } from "./runtime";

describe("detectNodeRuntime", () => {
  it("detects Next.js with npm ci and port 3000", () => {
    const result = detectNodeRuntime(
      JSON.stringify({ scripts: { dev: "next dev" }, dependencies: { next: "16.0.0" } }),
      ["package.json", "package-lock.json"],
    );
    expect(result).toMatchObject({ framework: "next", packageManager: "npm", script: "dev", port: 3000 });
    expect(result?.installArgs[0]).toBe("ci");
    expect(result?.runArgs).toContain("--hostname");
  });

  it("detects pnpm and the Vite development port", () => {
    const result = detectNodeRuntime(
      JSON.stringify({ scripts: { dev: "vite" }, devDependencies: { vite: "^7" } }),
      ["package.json", "pnpm-lock.yaml"],
    );
    expect(result).toMatchObject({ packageManager: "pnpm", framework: "vite", port: 5173 });
    expect(result?.installCommand).toBe("corepack");
  });

  it("detects explicit custom ports", () => {
    const result = detectNodeRuntime(
      JSON.stringify({ scripts: { dev: "astro dev --port 4322" }, dependencies: { astro: "^5" } }),
      ["package.json", "yarn.lock"],
    );
    expect(result).toMatchObject({ packageManager: "yarn", framework: "astro", port: 4322 });
  });

  it("rejects malformed manifests and missing start scripts", () => {
    expect(detectNodeRuntime("{", [])).toBeNull();
    expect(detectNodeRuntime(JSON.stringify({ dependencies: { vite: "^7" } }), [])).toBeNull();
  });

  it("detects Bun lockfiles", () => {
    const result = detectNodeRuntime(
      JSON.stringify({ scripts: { dev: "vite" }, dependencies: { vite: "^7" } }),
      ["package.json", "bun.lock"],
    );
    expect(result?.packageManager).toBe("bun");
  });
});
