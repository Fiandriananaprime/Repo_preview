import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getGithubInstallationToken } from "@/lib/github-app";
import { getProjectSandbox, previewNetworkPolicy, repositoryNetworkPolicy, SANDBOX_CWD } from "@/lib/sandbox";
import { writeProjectNotification } from "@/lib/project-telemetry";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getClaims();
  const userId = auth?.claims?.sub;
  if (authError || typeof userId !== "string") return NextResponse.json({ error: "Authentication required." }, { status: 401 });

  const { data: project } = await supabase
    .from("projects")
    .select("id,name,repository_name,repository_owner,default_branch,is_private,owner_id")
    .eq("id", id)
    .single();
  if (!project) return NextResponse.json({ error: "Project not found." }, { status: 404 });

  const cwd = `${SANDBOX_CWD}/${project.repository_name}`;
  let gitEnvironment: Record<string, string> = { GIT_TERMINAL_PROMPT: "0" };
  if (project.is_private) {
    const installation = await getGithubInstallationToken(userId);
    if (!installation?.token) return NextResponse.json({ error: "Reconnect the GitHub App to sync this private repository." }, { status: 403 });
    const basic = Buffer.from(`x-access-token:${installation.token}`).toString("base64");
    gitEnvironment = {
      GIT_TERMINAL_PROMPT: "0",
      GIT_CONFIG_COUNT: "1",
      GIT_CONFIG_KEY_0: "http.https://github.com/.extraheader",
      GIT_CONFIG_VALUE_0: `AUTHORIZATION: basic ${basic}`,
    };
  }

  try {
    const sandbox = await getProjectSandbox(id);
    const status = await sandbox.runCommand({ cmd: "git", args: ["status", "--porcelain"], cwd, timeoutMs: 10_000 });
    if (status.exitCode !== 0) {
      await writeProjectNotification(supabase, { ownerId: userId, projectId: id, type: "sync_failed", title: "Repository sync failed", message: "Could not inspect the local working tree." });
      return NextResponse.json({ error: "Could not inspect the repository working tree." }, { status: 502 });
    }
    if ((await status.stdout()).trim()) {
      await writeProjectNotification(supabase, { ownerId: userId, projectId: id, type: "sync_failed", title: "Repository sync blocked", message: "Local file changes were detected. Save a version or discard those changes before syncing." });
      return NextResponse.json({ error: "Local files have changed. Upstream sync is blocked to protect your work; save a version or discard those changes first." }, { status: 409 });
    }

    await sandbox.update({ networkPolicy: repositoryNetworkPolicy });
    try {
      const fetch = await sandbox.runCommand({
        cmd: "git",
        args: ["fetch", "--depth=1", "origin", project.default_branch],
        cwd,
        env: gitEnvironment,
        timeoutMs: 30_000,
      });
      if (fetch.exitCode !== 0) {
        await writeProjectNotification(supabase, { ownerId: userId, projectId: id, type: "sync_failed", title: "Repository sync failed", message: "Could not fetch the latest GitHub revision. Check the GitHub App permissions." });
        return NextResponse.json({ error: "Could not fetch the latest GitHub revision. Check the GitHub App repository permissions." }, { status: 502 });
      }
      const merge = await sandbox.runCommand({ cmd: "git", args: ["merge", "--ff-only", "FETCH_HEAD"], cwd, timeoutMs: 15_000 });
      if (merge.exitCode !== 0) {
        await writeProjectNotification(supabase, { ownerId: userId, projectId: id, type: "sync_failed", title: "Repository sync needs attention", message: "Fast-forward sync failed. Your current workspace was preserved." });
        return NextResponse.json({ error: "Fast-forward sync failed. Your current workspace was preserved." }, { status: 409 });
      }
      const head = await sandbox.runCommand({ cmd: "git", args: ["rev-parse", "HEAD"], cwd, timeoutMs: 10_000 });
      if (head.exitCode !== 0) return NextResponse.json({ error: "Sync completed, but the new revision could not be read." }, { status: 502 });
      const sha = (await head.stdout()).trim();
      const { error } = await supabase.from("projects").update({ last_synced_sha: sha }).eq("id", id);
      if (error) {
        await writeProjectNotification(supabase, { ownerId: userId, projectId: id, type: "sync_failed", title: "Sync metadata could not be saved", message: "The repository was updated, but its latest revision could not be recorded." });
        return NextResponse.json({ error: "Repository synced, but the revision could not be saved." }, { status: 500 });
      }
      await writeProjectNotification(supabase, { ownerId: userId, projectId: id, type: "sync_completed", title: "Repository synchronized", message: `${project.name} is now up to date with ${project.default_branch}. Revision ${sha.slice(0, 7)}.` });
      return NextResponse.json({ synced: true, sha });
    } finally {
      // The preview keeps running after a sync, so it must keep outbound access.
      await sandbox.update({ networkPolicy: previewNetworkPolicy() });
    }
  } catch (error) {
    await writeProjectNotification(supabase, { ownerId: userId, projectId: id, type: "sync_failed", title: "Repository sync failed", message: error instanceof Error ? error.message : "Could not sync this repository." });
    console.error("Upstream sync failed", error);
    return NextResponse.json({ error: "Could not sync this repository." }, { status: 502 });
  }
}
