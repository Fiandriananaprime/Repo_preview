import { NextResponse } from "next/server";
import { Sandbox } from "@vercel/sandbox";
import { getOwnedProject } from "@/lib/project-sandbox";
import { allowRequest } from "@/lib/request-guard";
import { PREVIEW_IDLE_TIMEOUT_MS, SANDBOX_TIMEOUT_MS } from "@/lib/sandbox";

export const runtime = "nodejs";
export const maxDuration = 20;

const LOG_PATH = "/tmp/repo-preview-preview.log";
const MAX_LOG_BYTES = 100_000;

async function getBranchLogContext(projectId: string, previewId: string) {
  const access = await getOwnedProject(projectId);
  if ("error" in access) return access;
  if (!/^[0-9a-f-]{36}$/i.test(previewId)) return { error: "Invalid preview id.", status: 400 } as const;
  const { data: preview, error } = await access.supabase
    .from("project_previews")
    .select("id,sandbox_name")
    .eq("id", previewId)
    .eq("project_id", projectId)
    .single();
  if (error || !preview) return { error: "Branch preview not found.", status: 404 } as const;
  return { ...access, preview } as const;
}

export async function GET(_request: Request, context: { params: Promise<{ id: string; previewId: string }> }) {
  const { id, previewId } = await context.params;
  const access = await getBranchLogContext(id, previewId);
  if ("error" in access) return NextResponse.json({ error: access.error }, { status: access.status });
  if (!(await allowRequest(access.userId, "branch-logs-read", 30, 60_000))) return NextResponse.json({ error: "Too many log requests." }, { status: 429 });

  const { data: stored } = await access.supabase
    .from("branch_preview_logs")
    .select("logs,updated_at")
    .eq("preview_id", previewId)
    .maybeSingle();

  try {
    const sandbox = await Sandbox.get({ name: access.preview.sandbox_name });
    await sandbox.extendTimeout(SANDBOX_TIMEOUT_MS);
    const result = await sandbox.runCommand({ cmd: "tail", args: ["-c", String(MAX_LOG_BYTES), LOG_PATH], timeoutMs: 5_000 });
    if (result.exitCode !== 0) {
      return NextResponse.json({ logs: stored?.logs ?? "", available: Boolean(stored?.logs), persisted: true, updatedAt: stored?.updated_at ?? null });
    }
    const logs = (await result.stdout()).slice(-MAX_LOG_BYTES);
    const { error: persistError } = await access.supabase
      .from("branch_preview_logs")
      .upsert({
        preview_id: previewId,
        project_id: id,
        owner_id: access.userId,
        logs,
        updated_at: new Date().toISOString(),
      }, { onConflict: "preview_id" });
    if (persistError) console.error("Could not persist branch preview logs", persistError);
    const expiresAt = new Date(Date.now() + PREVIEW_IDLE_TIMEOUT_MS).toISOString();
    await access.supabase.from("project_previews").update({ expires_at: expiresAt }).eq("id", previewId);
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

export async function DELETE(_request: Request, context: { params: Promise<{ id: string; previewId: string }> }) {
  const { id, previewId } = await context.params;
  const access = await getBranchLogContext(id, previewId);
  if ("error" in access) return NextResponse.json({ error: access.error }, { status: access.status });
  if (!(await allowRequest(access.userId, "branch-logs-clear", 5, 60_000))) return NextResponse.json({ error: "Too many log clear requests." }, { status: 429 });

  const { error } = await access.supabase
    .from("branch_preview_logs")
    .upsert({
      preview_id: previewId,
      project_id: id,
      owner_id: access.userId,
      logs: "",
      updated_at: new Date().toISOString(),
    }, { onConflict: "preview_id" });
  if (error) return NextResponse.json({ error: "Could not clear persisted branch logs." }, { status: 500 });

  try {
    const sandbox = await Sandbox.get({ name: access.preview.sandbox_name });
    await sandbox.writeFiles([{ path: LOG_PATH, content: Buffer.alloc(0) }]);
  } catch {
    // Persisted logs remain cleared even if the branch Sandbox has expired.
  }
  return NextResponse.json({ cleared: true });
}
