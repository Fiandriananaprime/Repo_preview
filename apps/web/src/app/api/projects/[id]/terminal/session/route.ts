import { NextResponse } from "next/server";
import { decryptEnvironmentValue } from "@/lib/env-secrets";
import { allowRequest } from "@/lib/request-guard";
import { getOwnedSandbox } from "@/lib/project-sandbox";
import { TERMINAL_PORT } from "@/lib/terminal-server-source";

export const runtime = "nodejs";
export const maxDuration = 10;

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const access = await getOwnedSandbox(id);
  if ("error" in access) return NextResponse.json({ error: access.error }, { status: access.status });
  if (!(await allowRequest(access.userId, "terminal-session", 10, 60_000))) return NextResponse.json({ error: "Too many terminal sessions requested. Try again in a minute." }, { status: 429 });
  if (access.session.status !== "running" || !access.session.terminal_token_encrypted) {
    return NextResponse.json({ error: "Start the preview before opening its terminal." }, { status: 409 });
  }

  try {
    const token = decryptEnvironmentValue(access.session.terminal_token_encrypted);
    const ticketResponse = await fetch(access.sandbox.domain(TERMINAL_PORT), {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ action: "issue-ticket" }),
      cache: "no-store",
      signal: AbortSignal.timeout(5_000),
    });
    if (!ticketResponse.ok) throw new Error("Ticket issuance failed.");
    const ticketData = await ticketResponse.json() as { ticket?: string };
    if (!ticketData.ticket || !/^[A-Za-z0-9_-]{32,128}$/.test(ticketData.ticket)) throw new Error("Invalid terminal ticket.");
    const endpoint = new URL(access.sandbox.domain(TERMINAL_PORT));
    endpoint.protocol = endpoint.protocol === "https:" ? "wss:" : "ws:";
    endpoint.pathname = "/terminal";
    endpoint.search = "";
    endpoint.searchParams.set("ticket", ticketData.ticket);
    return NextResponse.json({ url: endpoint.toString() }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "The interactive terminal endpoint is not available." }, { status: 502 });
  }
}
