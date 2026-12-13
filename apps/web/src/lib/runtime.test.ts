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

  it("uses the exposed Vite preview port for preview scripts", () => {
    const result = detectNodeRuntime(
      JSON.stringify({ scripts: { preview: "vite preview" }, dependencies: { vite: "^7" } }),
      ["package.json", "yarn.lock"],
    );
    expect(result).toMatchObject({ packageManager: "yarn", framework: "vite", port: 4173 });
    expect(result?.installArgs).toEqual(["yarn", "install", "--ignore-scripts", "--frozen-lockfile"]);
  });

  it("ignores custom ports that the Sandbox did not expose", () => {
    const result = detectNodeRuntime(
      JSON.stringify({ scripts: { dev: "astro dev --port 4322" }, dependencies: { astro: "^5" } }),
      ["package.json", ".yarnrc.yml", "yarn.lock"],
    );
    expect(result).toMatchObject({ framework: "astro", port: 4321 });
    expect(result?.installArgs).toEqual(["yarn", "install", "--ignore-scripts", "--immutable"]);
  });

  it("accepts an explicit port when it is exposed", () => {
    const result = detectNodeRuntime(
      JSON.stringify({ scripts: { dev: "vite --port 8080" }, dependencies: { vite: "^7" } }),
      ["package.json"],
    );
    expect(result?.port).toBe(8080);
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
