import { NextResponse } from "next/server";
import { Sandbox } from "@vercel/sandbox";
import { getOwnedProject } from "@/lib/project-sandbox";
import { PREVIEW_IDLE_TIMEOUT_MS, SANDBOX_TIMEOUT_MS } from "@/lib/sandbox";

export const runtime = "nodejs";

export async function GET(_request: Request, context: { params: Promise<{ id: string; previewId: string }> }) {
  const { id, previewId } = await context.params;
  const access = await getOwnedProject(id);
  if ("error" in access) return NextResponse.json({ error: access.error }, { status: access.status });
  const { data: preview } = await access.supabase.from("project_previews")
    .select("id,sandbox_name,status")
    .eq("id", previewId).eq("project_id", id).single();
  if (!preview) return NextResponse.json({ error: "Branch preview not found." }, { status: 404 });
  try {
    const sandbox = await Sandbox.get({ name: preview.sandbox_name });
    await sandbox.extendTimeout(SANDBOX_TIMEOUT_MS);
    const result = await sandbox.runCommand({ cmd: "tail", args: ["-n", "500", "/tmp/repo-preview-preview.log"], timeoutMs: 5_000 });
    if (result.exitCode !== 0) return NextResponse.json({ logs: "", available: false });
    const expiresAt = new Date(Date.now() + PREVIEW_IDLE_TIMEOUT_MS).toISOString();
    await access.supabase.from("project_previews").update({ expires_at: expiresAt }).eq("id", previewId);
    return NextResponse.json({ logs: (await result.stdout()).slice(-100_000), available: true });
  } catch {
    return NextResponse.json({ logs: "", available: false });
  }
}
