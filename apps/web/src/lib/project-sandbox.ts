import { createClient } from "@/lib/supabase/server";
import { getProjectSandbox, SANDBOX_CWD, SANDBOX_TIMEOUT_MS } from "@/lib/sandbox";
import { isPathInsideProject, safeProjectPath } from "@/lib/validation";

export { safeProjectPath };

export async function getOwnedProject(projectId: string) {
  if (!/^[0-9a-f-]{36}$/i.test(projectId)) return { error: "Invalid project id.", status: 400 } as const;

  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getClaims();
  const userId = auth?.claims?.sub;
  if (authError || typeof userId !== "string") return { error: "Authentication required.", status: 401 } as const;

  const { data: project, error } = await supabase
    .from("projects")
    .select("id,repository_name,repository_owner,owner_id,default_branch,is_private")
    .eq("id", projectId)
    .single();
  if (error || !project) return { error: "Project not found.", status: 404 } as const;
  return { supabase, project, userId } as const;
}

export async function getOwnedSandbox(projectId: string) {
  const owned = await getOwnedProject(projectId);
  if ("error" in owned) return owned;

  const { data: session } = await owned.supabase
    .from("sandbox_sessions")
    .select("id,status,preview_url,preview_port,expires_at,sandbox_name,terminal_token_encrypted")
    .eq("project_id", projectId)
    .single();
  if (!session) return { error: "Sandbox not found for this project.", status: 404 } as const;

  try {
    const sandbox = await getProjectSandbox(projectId);
    const candidate = `${SANDBOX_CWD}/${owned.project.repository_name}`;
    const rootResult = await sandbox.runCommand({ cmd: "realpath", args: ["-e", candidate], timeoutMs: 5_000 });
    if (rootResult.exitCode !== 0) return { error: "Project directory is unavailable.", status: 404 } as const;
    const projectRoot = (await rootResult.stdout()).trim();
    await sandbox.extendTimeout(SANDBOX_TIMEOUT_MS);

    return { ...owned, session, sandbox, cwd: projectRoot } as const;
  } catch {
    return { error: "Could not connect to the project sandbox. It may have expired; start a new preview to recreate it.", status: 502 } as const;
  }
}

export async function resolveProjectPath(
  sandbox: Awaited<ReturnType<typeof getProjectSandbox>>,
  projectRoot: string,
  relativePath: string,
) {
  const result = await sandbox.runCommand({
    cmd: "realpath",
    args: ["-m", "--", `${projectRoot}/${relativePath}`],
    timeoutMs: 5_000,
  });
  if (result.exitCode !== 0) return null;
  const resolved = (await result.stdout()).trim();
  return isPathInsideProject(projectRoot, resolved) ? resolved : null;
}

export async function resolveProjectDirectory(
  sandbox: Awaited<ReturnType<typeof getProjectSandbox>>,
  projectRoot: string,
  relativePath: string,
) {
  const safePath = relativePath === "." ? "." : safeProjectPath(relativePath);
  if (safePath === null) return null;

  const candidate = safePath === "." ? projectRoot : `${projectRoot}/${safePath}`;
  const result = await sandbox.runCommand({
    cmd: "realpath",
    args: ["-e", "--", candidate],
    timeoutMs: 5_000,
  });
  if (result.exitCode !== 0) return null;

  const resolved = (await result.stdout()).trim();
  if (!isPathInsideProject(projectRoot, resolved)) return null;

  const directory = await sandbox.runCommand({
    cmd: "test",
    args: ["-d", resolved],
    timeoutMs: 5_000,
  });
  return directory.exitCode === 0 ? resolved : null;
}
