import { describe, expect, it } from "vitest";
import { isPathInsideProject, parseGitHubRepositoryUrl, safeProjectPath } from "./validation";

describe("parseGitHubRepositoryUrl", () => {
  it("normalizes a valid HTTPS repository URL", () => {
    expect(parseGitHubRepositoryUrl("https://github.com/vercel/next.js")).toEqual({
      owner: "vercel",
      repository: "next.js",
      cloneUrl: "https://github.com/vercel/next.js.git",
      repositoryUrl: "https://github.com/vercel/next.js",
    });
  });

  it("accepts a trailing .git suffix", () => {
    expect(parseGitHubRepositoryUrl("https://github.com/vercel/next.js.git")?.repository).toBe("next.js");
  });

  it.each([
    "http://github.com/vercel/next.js",
    "https://github.com.evil.test/vercel/next.js",
    "https://evil.test/github.com/vercel/next.js",
    "https://user:password@github.com/vercel/next.js",
    "https://github.com/vercel/next.js?token=secret",
    "https://github.com/vercel/next.js#readme",
    "https://github.com/vercel",
    "https://github.com/vercel/next.js/tree/main",
    "",
    null,
    42,
  ])("rejects unsafe or malformed input: %s", (value) => {
    expect(parseGitHubRepositoryUrl(value)).toBeNull();
  });

  it("rejects excessively long input", () => {
    expect(parseGitHubRepositoryUrl(`https://github.com/${"a".repeat(400)}/repo`)).toBeNull();
  });
});

describe("safeProjectPath", () => {
  it.each([
    ["src/index.ts", "src/index.ts"],
    ["README.md", "README.md"],
    ["./src/index.ts", "src/index.ts"],
    ["src\\components\\button.tsx", "src/components/button.tsx"],
  ])("normalizes safe path %s", (input, expected) => {
    expect(safeProjectPath(input)).toBe(expected);
  });

  it.each([
    "../secret",
    "src/../../secret",
    "/etc/passwd",
    "C:\\Windows\\system.ini",
    ".git/config",
    "node_modules/package/index.js",
    "src//index.ts",
    "src/./index.ts",
    "",
    null,
    123,
    "a".repeat(501),
    "src\u0000file",
  ])("rejects unsafe path %s", (input) => {
    expect(safeProjectPath(input)).toBeNull();
  });
});

describe("isPathInsideProject", () => {
  it("accepts the root and descendants", () => {
    expect(isPathInsideProject("/workspace/app", "/workspace/app")).toBe(true);
    expect(isPathInsideProject("/workspace/app", "/workspace/app/src/index.ts")).toBe(true);
  });

  it("rejects sibling-prefix paths and parent paths", () => {
    expect(isPathInsideProject("/workspace/app", "/workspace/application/secret")).toBe(false);
    expect(isPathInsideProject("/workspace/app", "/workspace/secret")).toBe(false);
  });
});
