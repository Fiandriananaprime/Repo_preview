import { NextResponse } from "next/server";
import { readBoundedJson } from "@/lib/read-bounded-json";
import { Sandbox } from "@vercel/sandbox";
import { getOwnedProject } from "@/lib/project-sandbox";
import { elapsedSeconds, recordPreviewUsage, writeProjectNotification } from "@/lib/project-telemetry";

export const runtime = "nodejs";
export const maxDuration = 30;

async function getPreview(projectId: string, previewId: string) {
  const access = await getOwnedProject(projectId);
  if ("error" in access) return access;
  if (!/^[0-9a-f-]{36}$/i.test(previewId)) return { error: "Invalid preview id.", status: 400 } as const;
  const { data: preview, error } = await access.supabase
    .from("project_previews")
    .select("id,sandbox_name,status,preview_url,preview_port,source_ref,source_type,started_at")
    .eq("project_id", projectId)
    .eq("id", previewId)
    .single();
  if (error || !preview) return { error: "Branch preview not found.", status: 404 } as const;
  return { ...access, preview } as const;
}

export async function POST(request: Request, context: { params: Promise<{ id: string; previewId: string }> }) {
  const { id, previewId } = await context.params;
  const access = await getPreview(id, previewId);
  if ("error" in access) return NextResponse.json({ error: access.error }, { status: access.status });

  const parsed = await readBoundedJson<{ action?: unknown }>(request, 8192);
  if (!parsed.ok) return NextResponse.json({ error: parsed.reason === "too_large" ? "Request body is too large." : "Invalid JSON body." }, { status: parsed.reason === "too_large" ? 413 : 400 });
  const body = parsed.data;
  if (body.action !== "stop") return NextResponse.json({ error: "Unsupported preview action." }, { status: 400 });

  try {
    const sandbox = await Sandbox.get({ name: access.preview.sandbox_name });
    await sandbox.stop();
    const { error } = await access.supabase.from("project_previews").update({
      status: "stopped",
      preview_url: null,
      preview_port: null,
      terminal_token_encrypted: null,
      expires_at: null,
      stopped_at: new Date().toISOString(),
    }).eq("id", previewId).eq("project_id", id);
    if (error) return NextResponse.json({ error: "Sandbox stopped but its status could not be saved." }, { status: 500 });
    const label = `${access.preview.source_type === "pull_request" ? "Pull request" : "Branch"} ${access.preview.source_ref}`;
    await writeProjectNotification(access.supabase, { ownerId: access.userId, projectId: id, previewId, type: "preview_stopped", title: "Branch preview stopped", message: `${label} preview was stopped.` });
    await recordPreviewUsage(access.supabase, { ownerId: access.userId, projectId: id, previewId, kind: "branch", event: "stopped", durationSeconds: elapsedSeconds(access.preview.started_at) });
    return NextResponse.json({ stopped: true });
  } catch {
    return NextResponse.json({ error: "Could not stop this branch preview." }, { status: 502 });
  }
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string; previewId: string }> }) {
  const { id, previewId } = await context.params;
  const access = await getPreview(id, previewId);
  if ("error" in access) return NextResponse.json({ error: access.error }, { status: access.status });

  try {
    try {
      const sandbox = await Sandbox.get({ name: access.preview.sandbox_name });
      await sandbox.stop().catch(() => undefined);
      await sandbox.delete();
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "";
      if (!/not found|404|does not exist|expired/i.test(message)) {
        return NextResponse.json({ error: "Could not delete this branch Sandbox." }, { status: 502 });
      }
    }
    const { error: screenshotError } = await access.supabase.storage
      .from("project-screenshots")
      .remove([`${id}/branches/${previewId}/latest.png`]);
    if (screenshotError) return NextResponse.json({ error: "Sandbox deleted but its screenshot could not be removed." }, { status: 502 });
    const { error } = await access.supabase
      .from("project_previews")
      .delete()
      .eq("id", previewId)
      .eq("project_id", id);
    if (error) return NextResponse.json({ error: "Sandbox deleted but preview metadata could not be removed." }, { status: 500 });
    const label = `${access.preview.source_type === "pull_request" ? "Pull request" : "Branch"} ${access.preview.source_ref}`;
    await writeProjectNotification(access.supabase, { ownerId: access.userId, projectId: id, previewId, type: "preview_stopped", title: "Branch preview deleted", message: `${label} preview and its Sandbox were deleted.` });
    await recordPreviewUsage(access.supabase, { ownerId: access.userId, projectId: id, previewId, kind: "branch", event: "stopped", durationSeconds: elapsedSeconds(access.preview.started_at) });
    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error("Branch preview deletion failed", error);
    return NextResponse.json({ error: "Could not delete this branch preview." }, { status: 500 });
  }
}
