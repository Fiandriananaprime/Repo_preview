import { NextResponse } from "next/server";
import { getOwnedSandbox, resolveProjectPath, safeProjectPath } from "@/lib/project-sandbox";

export const runtime = "nodejs";
export const maxDuration = 30;
const MAX_FILE_BYTES = 200 * 1024;

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const access = await getOwnedSandbox(id);
  if ("error" in access) return NextResponse.json({ error: access.error }, { status: access.status });

  const requestedPath = new URL(request.url).searchParams.get("path");
  if (requestedPath) {
    const path = safeProjectPath(requestedPath);
    if (!path) return NextResponse.json({ error: "Invalid file path." }, { status: 400 });

    try {
      const resolvedPath = await resolveProjectPath(access.sandbox, access.cwd, path);
      if (!resolvedPath) return NextResponse.json({ error: "File path is outside the project." }, { status: 400 });

      const buffer = await access.sandbox.readFileToBuffer({ path: resolvedPath });
      if (!buffer) return NextResponse.json({ error: "File not found." }, { status: 404 });
      if (buffer.byteLength > MAX_FILE_BYTES) {
        return NextResponse.json({ error: "File exceeds the 200 KB editor limit." }, { status: 413 });
      }

      const content = buffer.toString("utf8");
      if (content.includes("\\u0000")) {
        return NextResponse.json({ error: "Binary files cannot be opened in the editor." }, { status: 415 });
      }

      return NextResponse.json({ path, content });
    } catch {
      return NextResponse.json({ error: "Could not read this file." }, { status: 404 });
    }
  }

  try {
    const result = await access.sandbox.runCommand({
      cmd: "find",
      args: [
        ".",
        "-maxdepth",
        "5",
        "-type",
        "f",
        "-not",
        "-path",
        "./node_modules/*",
        "-not",
        "-path",
        "./.git/*",
        "-not",
        "-name",
        "*.lock",
      ],
      cwd: access.cwd,
      timeoutMs: 10_000,
    });

    if (result.exitCode !== 0) return NextResponse.json({ error: "Could not list project files." }, { status: 502 });
    const files = (await result.stdout())
      .split("\\n")
      .filter(Boolean)
      .slice(0, 1_000)
      .map((path) => path.replace(/^\.\//, ""));
    return NextResponse.json({ files });
  } catch {
    return NextResponse.json({ error: "Could not list project files." }, { status: 502 });
  }
}

export async function PUT(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const access = await getOwnedSandbox(id);
  if ("error" in access) return NextResponse.json({ error: access.error }, { status: access.status });

  let body: { path?: unknown; content?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const path = safeProjectPath(body.path);
  if (!path || typeof body.content !== "string") {
    return NextResponse.json({ error: "A valid path and text content are required." }, { status: 400 });
  }
  if (Buffer.byteLength(body.content, "utf8") > MAX_FILE_BYTES) {
    return NextResponse.json({ error: "File exceeds the 200 KB editor limit." }, { status: 413 });
  }

  try {
    const resolvedPath = await resolveProjectPath(access.sandbox, access.cwd, path);
    if (!resolvedPath) return NextResponse.json({ error: "File path is outside the project." }, { status: 400 });

    await access.sandbox.writeFiles([{ path: resolvedPath, content: Buffer.from(body.content, "utf8") }]);
    return NextResponse.json({ saved: true, path });
  } catch {
    return NextResponse.json({ error: "Could not save this file." }, { status: 500 });
  }
}
