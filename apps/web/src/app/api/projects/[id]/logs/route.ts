import { NextResponse } from "next/server";
import { getOwnedProject } from "@/lib/project-sandbox";
import { ensureSandboxRoot, extendSandboxTimeout, getProjectSandbox, PREVIEW_IDLE_TIMEOUT_MS } from "@/lib/sandbox";

export const runtime = "nodejs";
export const maxDuration = 20;

const LOG_PATH = "/tmp/repo-preview-preview.log";
const MAX_LOG_BYTES = 100_000;

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const access = await getOwnedProject(id);
  if ("error" in access) return NextResponse.json({ error: access.error }, { status: access.status });

  const { data: stored } = await access.supabase
    .from("project_preview_logs")
    .select("logs,updated_at")
    .eq("project_id", id)
    .maybeSingle();

  try {
    const sandbox = await getProjectSandbox(id);
    await ensureSandboxRoot(sandbox);
    await extendSandboxTimeout(sandbox);
    const result = await sandbox.runCommand({
      cmd: "tail",
      args: ["-c", String(MAX_LOG_BYTES), LOG_PATH],
      timeoutMs: 5_000,
    });
    if (result.exitCode !== 0) {
      return NextResponse.json({ logs: stored?.logs ?? "", available: Boolean(stored?.logs), persisted: true, updatedAt: stored?.updated_at ?? null });
    }

    const logs = (await result.stdout()).slice(-MAX_LOG_BYTES);
    const { error: persistError } = await access.supabase
      .from("project_preview_logs")
      .upsert({
        project_id: id,
        owner_id: access.userId,
        logs,
        updated_at: new Date().toISOString(),
      }, { onConflict: "project_id" });
    if (persistError) console.error("Could not persist preview logs", persistError);

    const expiresAt = new Date(Date.now() + PREVIEW_IDLE_TIMEOUT_MS).toISOString();
    await access.supabase.from("sandbox_sessions").update({ expires_at: expiresAt }).eq("project_id", id);
    return NextResponse.json({ logs, available: true, persisted: !persistError, expiresAt });
  } catch {
    return NextResponse.json({
      logs: stored?.logs ?? "",
      available: Boolean(stored?.logs),
      persisted: true,
      updatedAt: stored?.updated_at ?? null,
    });
  }
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const access = await getOwnedProject(id);
  if ("error" in access) return NextResponse.json({ error: access.error }, { status: access.status });

  const { error } = await access.supabase
    .from("project_preview_logs")
    .upsert({ project_id: id, owner_id: access.userId, logs: "", updated_at: new Date().toISOString() }, { onConflict: "project_id" });
  if (error) return NextResponse.json({ error: "Could not clear persisted preview logs." }, { status: 500 });

  try {
    const sandbox = await getProjectSandbox(id);
    await sandbox.writeFiles([{ path: LOG_PATH, content: Buffer.alloc(0) }]);
  } catch {
    // Persisted logs are cleared even when the Sandbox has already expired.
  }
  return NextResponse.json({ cleared: true });
}
