import { NextResponse } from "next/server";
import { getOwnedSandbox } from "@/lib/project-sandbox";

export const runtime = "nodejs";
export const maxDuration = 30;

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const access = await getOwnedSandbox(id);
  if ("error" in access) return NextResponse.json({ error: access.error }, { status: access.status });

  const result = await access.sandbox.runCommand({
    cmd: "git",
    args: ["log", "-20", "--date=iso-strict", "--format=%H%x09%ad%x09%s"],
    cwd: access.cwd,
    timeoutMs: 10_000,
  });
  if (result.exitCode !== 0) return NextResponse.json({ error: "Could not read project history." }, { status: 502 });
  const versions = (await result.stdout()).split("\n").filter(Boolean).map((line) => {
    const [sha, createdAt, ...message] = line.split("\t");
    return { sha, createdAt, message: message.join("\t") };
  });
  return NextResponse.json({ versions });
}

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const access = await getOwnedSandbox(id);
  if ("error" in access) return NextResponse.json({ error: access.error }, { status: access.status });

  const status = await access.sandbox.runCommand({
    cmd: "git", args: ["status", "--porcelain"], cwd: access.cwd, timeoutMs: 10_000,
  });
  if (status.exitCode !== 0) return NextResponse.json({ error: "Could not inspect project changes." }, { status: 502 });
  if (!(await status.stdout()).trim()) return NextResponse.json({ error: "There are no changes to save." }, { status: 409 });

  const add = await access.sandbox.runCommand({
    cmd: "git",
    args: ["-c", "core.hooksPath=/dev/null", "add", "-A", "--", "."],
    cwd: access.cwd,
    timeoutMs: 15_000,
  });
  if (add.exitCode !== 0) return NextResponse.json({ error: "Could not stage project changes." }, { status: 502 });

  const commit = await access.sandbox.runCommand({
    cmd: "git",
    args: ["-c", "core.hooksPath=/dev/null", "-c", "user.name=Repo Preview", "-c", "user.email=snapshots@repo-preview.local", "commit", "-m", "Save project version"],
    cwd: access.cwd,
    timeoutMs: 20_000,
  });
  if (commit.exitCode !== 0) return NextResponse.json({ error: (await commit.stderr()).slice(-2_000) || "Could not save this version." }, { status: 502 });
  const head = await access.sandbox.runCommand({ cmd: "git", args: ["rev-parse", "HEAD"], cwd: access.cwd, timeoutMs: 5_000 });
  return NextResponse.json({ saved: true, sha: (await head.stdout()).trim() }, { status: 201 });
}
