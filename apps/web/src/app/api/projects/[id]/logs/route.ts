import { NextResponse } from "next/server";
import { getOwnedSandbox } from "@/lib/project-sandbox";
import { PREVIEW_IDLE_TIMEOUT_MS, SANDBOX_TIMEOUT_MS } from "@/lib/sandbox";

export const runtime = "nodejs";
export const maxDuration = 20;

const LOG_PATH = "/tmp/repo-preview-preview.log";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const access = await getOwnedSandbox(id);
  if ("error" in access) return NextResponse.json({ error: access.error }, { status: access.status });

  try {
    await access.sandbox.extendTimeout(SANDBOX_TIMEOUT_MS);
    const result = await access.sandbox.runCommand({
      cmd: "tail",
      args: ["-n", "500", LOG_PATH],
      timeoutMs: 5_000,
    });
    if (result.exitCode !== 0) return NextResponse.json({ logs: "", available: false });
    const expiresAt = new Date(Date.now() + PREVIEW_IDLE_TIMEOUT_MS).toISOString();
    await access.supabase.from("sandbox_sessions").update({ expires_at: expiresAt }).eq("id", access.session.id);
    return NextResponse.json({ logs: (await result.stdout()).slice(-100_000), available: true, expiresAt });
  } catch {
    return NextResponse.json({ logs: "", available: false });
  }
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const access = await getOwnedSandbox(id);
  if ("error" in access) return NextResponse.json({ error: access.error }, { status: access.status });
  try {
    await access.sandbox.writeFiles([{ path: LOG_PATH, content: Buffer.alloc(0) }]);
    return NextResponse.json({ cleared: true });
  } catch {
    return NextResponse.json({ error: "Could not clear preview logs." }, { status: 500 });
  }
}
