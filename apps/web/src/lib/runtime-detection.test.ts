import { describe, expect, it } from "vitest";
import { detectFramework, detectPackageManager, installCommand, previewCommand, resolvePreviewPort } from "./runtime-detection";

describe("runtime detection", () => {
  it("prefers packageManager and otherwise detects lockfiles", () => {
    expect(detectPackageManager({ packageManager: "pnpm@9.15.9" }, ["yarn.lock"])).toBe("pnpm");
    expect(detectPackageManager({}, ["pnpm-lock.yaml"])).toBe("pnpm");
    expect(detectPackageManager({}, ["yarn.lock"])).toBe("yarn");
    expect(detectPackageManager({}, ["bun.lock"])).toBe("bun");
    expect(detectPackageManager({}, ["package-lock.json"])).toBe("npm");
  });

  it("detects common frameworks from dependencies", () => {
    expect(detectFramework({ dependencies: { next: "16" } })).toBe("next");
    expect(detectFramework({ devDependencies: { vite: "7" } })).toBe("vite");
    expect(detectFramework({ dependencies: { "@sveltejs/kit": "2" } })).toBe("sveltekit");
    expect(detectFramework({})).toBe("custom");
  });

  it("chooses an exposed default port and accepts known script ports", () => {
    expect(resolvePreviewPort("vite")).toBe(5173);
    expect(resolvePreviewPort("angular")).toBe(4200);
    expect(resolvePreviewPort("vite", "vite --host --port 4173")).toBe(4173);
    expect(resolvePreviewPort("vite", "vite --port 9999")).toBe(5173);
  });

  it("uses safe install commands that skip dependency lifecycle scripts", () => {
    expect(installCommand("npm").args).toContain("--ignore-scripts");
    expect(installCommand("pnpm").args).toContain("--ignore-scripts");
    expect(installCommand("bun").args).toContain("--ignore-scripts");
    expect(installCommand("yarn").args).toContain("--mode=skip-builds");
  });

  it("builds the correct package-manager run command", () => {
    expect(previewCommand("pnpm", "dev", "vite", 5173).cmd).toBe("corepack");
    expect(previewCommand("yarn", "dev", "next", 3000).args).toContain("--hostname");
    expect(previewCommand("npm", "dev", "custom", 3000).args).toEqual(["run", "dev"]);
    expect(previewCommand("bun", "dev", "custom", 3000).args).toContain("bun");
  });
});
