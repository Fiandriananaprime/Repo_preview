import { NextResponse } from "next/server";
import { getOwnedSandbox } from "@/lib/project-sandbox";

export const runtime = "nodejs";
export const maxDuration = 30;

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const access = await getOwnedSandbox(id);
  if ("error" in access) return NextResponse.json({ error: access.error }, { status: access.status });

  let body: { sha?: unknown };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 }); }
  if (typeof body.sha !== "string" || !/^[a-f0-9]{40}$/i.test(body.sha)) {
    return NextResponse.json({ error: "A valid version SHA is required." }, { status: 400 });
  }

  const exists = await access.sandbox.runCommand({
    cmd: "git", args: ["cat-file", "-e", `${body.sha}^{commit}`], cwd: access.cwd, timeoutMs: 5_000,
  });
  if (exists.exitCode !== 0) return NextResponse.json({ error: "That version does not exist in this repository." }, { status: 404 });

  const backup = `repo-preview-before-restore-${Date.now()}`;
  const branch = await access.sandbox.runCommand({
    cmd: "git", args: ["branch", backup, "HEAD"], cwd: access.cwd, timeoutMs: 5_000,
  });
  if (branch.exitCode !== 0) return NextResponse.json({ error: "Could not create a recovery branch." }, { status: 502 });

  const reset = await access.sandbox.runCommand({
    cmd: "git", args: ["reset", "--hard", body.sha], cwd: access.cwd, timeoutMs: 10_000,
  });
  if (reset.exitCode !== 0) return NextResponse.json({ error: "Could not restore this version." }, { status: 502 });
  return NextResponse.json({ restored: true, recoveryBranch: backup });
}
