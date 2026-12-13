import { NextResponse } from "next/server";
import { readBoundedJson } from "@/lib/read-bounded-json";
import { getOwnedSandbox, resolveProjectPath, safeProjectPath } from "@/lib/project-sandbox";

export const runtime = "nodejs";
export const maxDuration = 20;
const MAX_UPLOAD_BYTES = 1024 * 1024;

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const access = await getOwnedSandbox(id);
  if ("error" in access) return NextResponse.json({ error: access.error }, { status: access.status });

  const parsed = await readBoundedJson<{ path?: unknown; contentBase64?: unknown }>(request, 1_500_000);
  if (!parsed.ok) return NextResponse.json({ error: parsed.reason === "too_large" ? "Upload request exceeds the 1 MB file limit." : "Invalid JSON body." }, { status: parsed.reason === "too_large" ? 413 : 400 });
  const body = parsed.data;
  const path = safeProjectPath(body.path);
  if (!path || typeof body.contentBase64 !== "string" || body.contentBase64.length > Math.ceil(MAX_UPLOAD_BYTES * 4 / 3) + 8) {
    return NextResponse.json({ error: "Provide a valid project path and a file smaller than 1 MB." }, { status: 400 });
  }
  if (!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(body.contentBase64)) {
    return NextResponse.json({ error: "File content must be valid base64." }, { status: 400 });
  }

  const content = Buffer.from(body.contentBase64, "base64");
  if (!content.length || content.byteLength > MAX_UPLOAD_BYTES) {
    return NextResponse.json({ error: "File must be between 1 byte and 1 MB." }, { status: 413 });
  }

  try {
    const resolved = await resolveProjectPath(access.sandbox, access.cwd, path);
    if (!resolved) return NextResponse.json({ error: "File path is outside the project." }, { status: 400 });
    const parent = resolved.slice(0, resolved.lastIndexOf("/"));
    const mkdir = await access.sandbox.runCommand({ cmd: "mkdir", args: ["-p", "--", parent], timeoutMs: 5_000 });
    if (mkdir.exitCode !== 0) return NextResponse.json({ error: "Could not create the destination folder." }, { status: 500 });
    await access.sandbox.writeFiles([{ path: resolved, content }]);
    return NextResponse.json({ uploaded: true, path, bytes: content.byteLength }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Could not upload this file." }, { status: 500 });
  }
}
