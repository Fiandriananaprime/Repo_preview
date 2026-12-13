import { NextResponse } from "next/server";
import { readBoundedJson } from "@/lib/read-bounded-json";
import { deleteProjectFile, getOwnedSandbox, readProjectFile, resolveProjectDirectory, safeProjectPath, writeProjectFile } from "@/lib/project-sandbox";

export const runtime = "nodejs";
export const maxDuration = 30;
const MAX_FILE_BYTES = 200 * 1024;
const MAX_BINARY_BYTES = 1024 * 1024;

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const access = await getOwnedSandbox(id);
  if ("error" in access) return NextResponse.json({ error: access.error }, { status: access.status });

  const url = new URL(request.url);
  const requestedDirectory = url.searchParams.get("directory");
  if (requestedDirectory !== null) {
    const directory = requestedDirectory === "." ? "." : safeProjectPath(requestedDirectory);
    if (directory === null) return NextResponse.json({ error: "Invalid directory path." }, { status: 400 });
    try {
      const resolvedDirectory = await resolveProjectDirectory(access.sandbox, access.cwd, directory);
      if (!resolvedDirectory) return NextResponse.json({ error: "Directory not found or outside the project." }, { status: 404 });
      const result = await access.sandbox.runCommand({
        cmd: "find",
        args: [".", "-mindepth", "1", "-maxdepth", "1", "!", "-name", ".git", "!", "-name", "node_modules", "-printf", "%f\\t%y\\n"],
        cwd: resolvedDirectory,
        timeoutMs: 5_000,
      });
      if (result.exitCode !== 0) return NextResponse.json({ error: "Could not list this directory." }, { status: 502 });
      const entries = (await result.stdout()).split("\n").filter(Boolean).map((line) => {
        const [name, kind] = line.split("\t");
        return { name, path: directory === "." ? name : `${directory}/${name}`, type: kind === "d" ? "directory" : "file" };
      }).sort((a, b) => Number(b.type === "directory") - Number(a.type === "directory") || a.name.localeCompare(b.name));
      return NextResponse.json({ directory, entries });
    } catch {
      return NextResponse.json({ error: "Could not list this directory." }, { status: 502 });
    }
  }
  const requestedPath = url.searchParams.get("path");
  if (requestedPath) {
    const path = safeProjectPath(requestedPath);
    if (!path) return NextResponse.json({ error: "Invalid file path." }, { status: 400 });
    try {
      const buffer = await readProjectFile(access.sandbox, access.cwd, path, MAX_BINARY_BYTES);
      if (!buffer) return NextResponse.json({ error: "File not found, is a symlink, or exceeds the safe read limit." }, { status: 404 });

      if (url.searchParams.get("download") === "1") {
        if (buffer.byteLength > MAX_BINARY_BYTES) return NextResponse.json({ error: "Downloads are limited to 1 MB." }, { status: 413 });
        const filename = path.split("/").at(-1) || "download";
        return new Response(new Uint8Array(buffer), {
          headers: {
            "Content-Type": "application/octet-stream",
            "Content-Length": String(buffer.byteLength),
            "Content-Disposition": `attachment; filename="${filename.replace(/["\\\\\r\n]/g, "_")}"`,
            "X-Content-Type-Options": "nosniff",
            "Cache-Control": "private, no-store",
          },
        });
      }

      if (buffer.byteLength > MAX_FILE_BYTES) return NextResponse.json({ error: "File exceeds the 200 KB editor limit. Use Download instead." }, { status: 413 });
      const content = buffer.toString("utf8");
      if (content.includes("\0")) return NextResponse.json({ error: "Binary files cannot be opened in the text editor." }, { status: 415 });
      return NextResponse.json({ path, content });
    } catch {
      return NextResponse.json({ error: "Could not read this file." }, { status: 404 });
    }
  }

  try {
    const result = await access.sandbox.runCommand({
      cmd: "find",
      args: [
        ".", "-maxdepth", "6", "-type", "f",
        "-not", "-path", "./node_modules/*",
        "-not", "-path", "./.git/*",
        "-not", "-name", "*.lock",
      ],
      cwd: access.cwd,
      timeoutMs: 10_000,
    });
    if (result.exitCode !== 0) return NextResponse.json({ error: "Could not list project files." }, { status: 502 });
    const files = (await result.stdout())
      .split("\n")
      .filter(Boolean)
      .slice(0, 1_000)
      .map((filePath) => filePath.replace(/^\.\//, ""));
    return NextResponse.json({ files });
  } catch {
    return NextResponse.json({ error: "Could not list project files." }, { status: 502 });
  }
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const access = await getOwnedSandbox(id);
  if ("error" in access) return NextResponse.json({ error: access.error }, { status: access.status });
  const parsed = await readBoundedJson<{ path?: unknown; content?: unknown }>(request, 300_000);
  if (!parsed.ok) return NextResponse.json({ error: parsed.reason === "too_large" ? "Request body exceeds the 200 KB file limit." : "Invalid JSON body." }, { status: parsed.reason === "too_large" ? 413 : 400 });
  const body = parsed.data;

  const path = safeProjectPath(body.path);
  if (!path || typeof body.content !== "string") return NextResponse.json({ error: "A valid path and text content are required." }, { status: 400 });
  if (Buffer.byteLength(body.content, "utf8") > MAX_FILE_BYTES) return NextResponse.json({ error: "File exceeds the 200 KB editor limit." }, { status: 413 });
  if (body.content.includes("\0")) return NextResponse.json({ error: "Null bytes are not allowed in text files." }, { status: 400 });

  try {
    const created = await writeProjectFile(access.sandbox, access.cwd, path, Buffer.from(body.content, "utf8"), true, MAX_FILE_BYTES);
    if (!created) return NextResponse.json({ error: "Destination already exists or contains a symlink." }, { status: 409 });
    return NextResponse.json({ created: true, path }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Could not create this file." }, { status: 500 });
  }
}

export async function PUT(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const access = await getOwnedSandbox(id);
  if ("error" in access) return NextResponse.json({ error: access.error }, { status: access.status });

  const parsed = await readBoundedJson<{ path?: unknown; content?: unknown }>(request, 300_000);
  if (!parsed.ok) return NextResponse.json({ error: parsed.reason === "too_large" ? "Request body exceeds the 200 KB file limit." : "Invalid JSON body." }, { status: parsed.reason === "too_large" ? 413 : 400 });
  const body = parsed.data;
  const path = safeProjectPath(body.path);
  if (!path || typeof body.content !== "string") return NextResponse.json({ error: "A valid path and text content are required." }, { status: 400 });
  if (Buffer.byteLength(body.content, "utf8") > MAX_FILE_BYTES) return NextResponse.json({ error: "File exceeds the 200 KB editor limit." }, { status: 413 });
  if (body.content.includes("\0")) return NextResponse.json({ error: "Null bytes are not allowed in text files." }, { status: 400 });

  try {
    const saved = await writeProjectFile(access.sandbox, access.cwd, path, Buffer.from(body.content, "utf8"), false, MAX_FILE_BYTES);
    if (!saved) return NextResponse.json({ error: "File is missing, is a symlink, or cannot be written safely." }, { status: 404 });
    return NextResponse.json({ saved: true, path });
  } catch {
    return NextResponse.json({ error: "Could not save this file." }, { status: 500 });
  }
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const access = await getOwnedSandbox(id);
  if ("error" in access) return NextResponse.json({ error: access.error }, { status: access.status });

  const requestedPath = new URL(request.url).searchParams.get("path");
  const path = safeProjectPath(requestedPath);
  if (!path) return NextResponse.json({ error: "A valid project file path is required." }, { status: 400 });

  try {
    const removed = await deleteProjectFile(access.sandbox, access.cwd, path);
    if (!removed) return NextResponse.json({ error: "File not found, is a symlink, or cannot be deleted safely." }, { status: 404 });
    return NextResponse.json({ deleted: true, path });
  } catch {
    return NextResponse.json({ error: "Could not delete this file." }, { status: 500 });
  }
}
