import { NextResponse } from "next/server";
import { getOwnedSandbox, resolveProjectDirectory } from "@/lib/project-sandbox";
import { allowRequest } from "@/lib/request-guard";

export const runtime = "nodejs";
export const maxDuration = 45;

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const access = await getOwnedSandbox(id);
  if ("error" in access) return NextResponse.json({ error: access.error }, { status: access.status });

  if (!(await allowRequest(access.supabase, "terminal", 30, 60_000))) return NextResponse.json({ error: "Terminal command rate limit reached. Wait a minute and try again." }, { status: 429 });

  let body: { command?: unknown; cwd?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  if (typeof body.command !== "string" || !body.command.trim() || body.command.length > 2_000) {
    return NextResponse.json({ error: "Enter a command (maximum 2,000 characters)." }, { status: 400 });
  }

  const requestedDirectory = typeof body.cwd === "string" ? body.cwd : ".";
  const cwd = await resolveProjectDirectory(access.sandbox, access.cwd, requestedDirectory);
  if (!cwd) return NextResponse.json({ error: "Working directory must exist inside the project." }, { status: 400 });

  try {
    const result = await access.sandbox.runCommand({
      cmd: "bash",
      args: ["-lc", body.command],
      cwd,
      timeoutMs: 30_000,
    });
    const [stdout, stderr] = await Promise.all([result.stdout(), result.stderr()]);

    await access.supabase.from("sandbox_sessions").update({ expires_at: new Date(Date.now() + 20 * 60 * 1000).toISOString() }).eq("id", access.session.id);
    return NextResponse.json({
      exitCode: result.exitCode,
      stdout: stdout.slice(-20_000),
      stderr: stderr.slice(-20_000),
      timedOut: false,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Command execution failed.";
    return NextResponse.json(
      { error: message.slice(0, 1_000), timedOut: /timeout|timed out/i.test(message) },
      { status: 504 },
    );
  }
}
