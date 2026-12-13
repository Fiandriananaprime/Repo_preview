import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { SAFE_PROJECT_FS_SCRIPT } from "./safe-project-fs-script";

describe.skipIf(process.platform !== "linux")("sandbox symlink-safe file operations", () => {
  const temporaryDirectories: string[] = [];

  afterEach(() => {
    for (const directory of temporaryDirectories.splice(0)) {
      rmSync(directory, { recursive: true, force: true });
    }
  });

  it("supports regular file operations and refuses symlink traversal", () => {
    const temporary = mkdtempSync(join(tmpdir(), "repo-preview-safe-fs-"));
    temporaryDirectories.push(temporary);
    const root = join(temporary, "project");
    const outside = join(temporary, "outside");
    mkdirSync(root);
    mkdirSync(outside);
    const secret = join(outside, "secret.txt");
    writeFileSync(secret, "do-not-change");

    const script = join(temporary, "safe-fs.cjs");
    writeFileSync(script, SAFE_PROJECT_FS_SCRIPT);

    const run = (operation: string, relativePath: string, content?: string) => {
      const dataPath = join(temporary, "payload.bin");
      if (content !== undefined) writeFileSync(dataPath, content);
      return spawnSync(process.execPath, [script, root, operation, relativePath, content === undefined ? "" : dataPath, "1024"], {
        encoding: "utf8",
      });
    };

    expect(run("create", "nested/file.txt", "first").status).toBe(0);
    const read = run("read", "nested/file.txt");
    expect(read.status).toBe(0);
    expect(Buffer.from(read.stdout, "base64").toString("utf8")).toBe("first");

    expect(run("write", "nested/file.txt", "updated").status).toBe(0);
    expect(readFileSync(join(root, "nested", "file.txt"), "utf8")).toBe("updated");
    expect(run("create", "nested/walk.txt", "walk").status).toBe(0);
    expect(run("delete", "nested/file.txt").status).toBe(0);

    const directEntries = run("list", ".");
    expect(directEntries.status).toBe(0);
    expect(JSON.parse(directEntries.stdout)).toEqual(expect.arrayContaining([
      expect.objectContaining({ name: "nested", type: "directory" }),
    ]));
    const walkedFiles = run("walk", ".");
    expect(walkedFiles.status).toBe(0);
    expect(JSON.parse(walkedFiles.stdout)).toEqual(expect.arrayContaining(["nested/walk.txt"]));

    symlinkSync(outside, join(root, "linked-dir"), "dir");
    expect(run("write", "linked-dir/stolen.txt", "attack").status).not.toBe(0);
    expect(JSON.parse(run("walk", ".").stdout)).not.toContain("linked-dir/stolen.txt");
    expect(() => readFileSync(join(outside, "stolen.txt"))).toThrow();

    symlinkSync(secret, join(root, "secret-link.txt"), "file");
    expect(run("read", "secret-link.txt").status).not.toBe(0);
    expect(run("write", "secret-link.txt", "overwritten").status).not.toBe(0);
    expect(run("delete", "secret-link.txt").status).not.toBe(0);
    expect(readFileSync(secret, "utf8")).toBe("do-not-change");
  });
});
