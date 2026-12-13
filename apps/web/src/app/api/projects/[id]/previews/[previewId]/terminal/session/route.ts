import { NextResponse } from "next/server";
import { Sandbox } from "@vercel/sandbox";
import { decryptEnvironmentValue } from "@/lib/env-secrets";
import { getOwnedProject } from "@/lib/project-sandbox";
import { TERMINAL_PORT } from "@/lib/terminal-server-source";
import { SANDBOX_TIMEOUT_MS } from "@/lib/sandbox";

export const runtime = "nodejs";

export async function POST(_request: Request, context: { params: Promise<{ id: string; previewId: string }> }) {
  const { id, previewId } = await context.params;
  const access = await getOwnedProject(id);
  if ("error" in access) return NextResponse.json({ error: access.error }, { status: access.status });
  const { data: preview } = await access.supabase.from("project_previews")
    .select("id,sandbox_name,status,terminal_token_encrypted").eq("id", previewId).eq("project_id", id).single();
  if (!preview) return NextResponse.json({ error: "Branch preview not found." }, { status: 404 });
  if (preview.status !== "running" || !preview.terminal_token_encrypted) return NextResponse.json({ error: "Start the branch preview first." }, { status: 409 });
  try {
    const token = decryptEnvironmentValue(preview.terminal_token_encrypted);
    const sandbox = await Sandbox.get({ name: preview.sandbox_name });
    const resumed = await sandbox.runCommand({ cmd: "true", args: [], timeoutMs: 5_000 });
    if (resumed.exitCode !== 0) return NextResponse.json({ error: "Could not resume branch Sandbox. Restart the preview first." }, { status: 502 });
    await sandbox.extendTimeout(SANDBOX_TIMEOUT_MS);
    const endpoint = new URL(sandbox.domain(TERMINAL_PORT));
    endpoint.protocol = endpoint.protocol === "https:" ? "wss:" : "ws:";
    endpoint.pathname = "/terminal";
    endpoint.searchParams.set("token", token);
    return NextResponse.json({ url: endpoint.toString() });
  } catch {
    return NextResponse.json({ error: "Could not issue a branch preview terminal session." }, { status: 502 });
  }
}
