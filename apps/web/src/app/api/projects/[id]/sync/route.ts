import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getProjectSandbox, repositoryNetworkPolicy, SANDBOX_CWD } from "@/lib/sandbox";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getClaims();
  if (authError || typeof auth?.claims?.sub !== "string") return NextResponse.json({ error: "Authentication required." }, { status: 401 });

  const { data: project } = await supabase.from("projects").select("id,repository_name,default_branch").eq("id", id).single();
  if (!project) return NextResponse.json({ error: "Project not found." }, { status: 404 });

  const cwd = `${SANDBOX_CWD}/${project.repository_name}`;
  try {
    const sandbox = await getProjectSandbox(id);
    const status = await sandbox.runCommand({ cmd: "git", args: ["status", "--porcelain"], cwd, timeoutMs: 10_000 });
    if (status.exitCode !== 0) return NextResponse.json({ error: "Could not inspect the repository working tree." }, { status: 502 });
    if ((await status.stdout()).trim()) return NextResponse.json({ error: "Local files have changed. Upstream sync is blocked to protect your work; commit or discard those changes first." }, { status: 409 });

    await sandbox.update({ networkPolicy: repositoryNetworkPolicy });
    try {
      const fetch = await sandbox.runCommand({ cmd: "git", args: ["fetch", "--depth=1", "origin", project.default_branch], cwd, timeoutMs: 30_000 });
      if (fetch.exitCode !== 0) return NextResponse.json({ error: "Could not fetch the latest public GitHub revision." }, { status: 502 });
      const merge = await sandbox.runCommand({ cmd: "git", args: ["merge", "--ff-only", "FETCH_HEAD"], cwd, timeoutMs: 15_000 });
      if (merge.exitCode !== 0) return NextResponse.json({ error: "Fast-forward sync failed. Your current workspace was preserved." }, { status: 409 });
      const head = await sandbox.runCommand({ cmd: "git", args: ["rev-parse", "HEAD"], cwd, timeoutMs: 10_000 });
      if (head.exitCode !== 0) return NextResponse.json({ error: "Sync completed, but the new revision could not be read." }, { status: 502 });
      const sha = (await head.stdout()).trim();
      const { error } = await supabase.from("projects").update({ last_synced_sha: sha }).eq("id", id);
      if (error) return NextResponse.json({ error: "Repository synced, but the revision could not be saved." }, { status: 500 });
      return NextResponse.json({ synced: true, sha });
    } finally {
      await sandbox.update({ networkPolicy: "deny-all" });
    }
  } catch (error) {
    console.error("Upstream sync failed", error);
    return NextResponse.json({ error: "Could not sync this repository." }, { status: 502 });
  }
}
