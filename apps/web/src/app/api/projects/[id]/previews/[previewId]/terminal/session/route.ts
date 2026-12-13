import { NextResponse } from "next/server";
import { Sandbox } from "@vercel/sandbox";
import { decryptEnvironmentValue } from "@/lib/env-secrets";
import { getOwnedProject } from "@/lib/project-sandbox";
import { allowRequest } from "@/lib/request-guard";
import { TERMINAL_PORT } from "@/lib/terminal-server-source";
import { SANDBOX_TIMEOUT_MS } from "@/lib/sandbox";

export const runtime = "nodejs";

export async function POST(_request: Request, context: { params: Promise<{ id: string; previewId: string }> }) {
  const { id, previewId } = await context.params;
  const access = await getOwnedProject(id);
  if ("error" in access) return NextResponse.json({ error: access.error }, { status: access.status });
  if (!(await allowRequest(access.userId, "branch-terminal-session", 10, 60_000))) {
    return NextResponse.json({ error: "Too many terminal sessions requested. Try again in a minute." }, { status: 429 });
  }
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
    const ticketResponse = await fetch(sandbox.domain(TERMINAL_PORT), {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ action: "issue-ticket" }),
      cache: "no-store",
      signal: AbortSignal.timeout(5_000),
    });
    if (!ticketResponse.ok) throw new Error("Ticket issuance failed.");
    const ticketData = await ticketResponse.json() as { ticket?: string };
    if (!ticketData.ticket || !/^[A-Za-z0-9_-]{32,128}$/.test(ticketData.ticket)) throw new Error("Invalid terminal ticket.");
    const endpoint = new URL(sandbox.domain(TERMINAL_PORT));
    endpoint.protocol = endpoint.protocol === "https:" ? "wss:" : "ws:";
    endpoint.pathname = "/terminal";
    endpoint.search = "";
    endpoint.searchParams.set("ticket", ticketData.ticket);
    return NextResponse.json({ url: endpoint.toString() }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Could not issue a branch preview terminal session." }, { status: 502 });
  }
}
