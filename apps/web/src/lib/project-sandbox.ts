import { randomUUID } from "node:crypto";
import { createClient } from "@/lib/supabase/server";
import { getProjectSandbox, SANDBOX_CWD, SANDBOX_TIMEOUT_MS } from "@/lib/sandbox";
import { isPathInsideProject, safeProjectPath } from "@/lib/validation";

export { safeProjectPath };

type AccessError = {
  error: string;
  status: number;
};

type ProjectRow = {
  id: string;
  repository_url: string;
  repository_name: string;
  repository_owner: string;
  owner_id: string;
  default_branch: string;
  is_private: boolean;
};

type OwnedProject = {
  supabase: Awaited<ReturnType<typeof createClient>>;
  project: ProjectRow;
  userId: string;
};

type SandboxSessionRow = {
  id: string;
  status: string;
  preview_url: string | null;
  preview_port: number | null;
  expires_at: string | null;
  sandbox_name: string;
  terminal_token_encrypted: string | null;
};

type OwnedSandbox = OwnedProject & {
  session: SandboxSessionRow;
  sandbox: Awaited<ReturnType<typeof getProjectSandbox>>;
  cwd: string;
};

export async function getOwnedProject(projectId: string): Promise<OwnedProject | AccessError> {
  if (!/^[0-9a-f-]{36}$/i.test(projectId)) return { error: "Invalid project id.", status: 400 };

  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getClaims();
  const userId = auth?.claims?.sub;
  if (authError || typeof userId !== "string") return { error: "Authentication required.", status: 401 };

  const { data: project, error } = await supabase
    .from("projects")
    .select("id,repository_url,repository_name,repository_owner,owner_id,default_branch,is_private")
    .eq("id", projectId)
    .single();
  if (error || !project) return { error: "Project not found.", status: 404 };

  return {
    supabase,
    project: project as ProjectRow,
    userId,
  };
}

export async function getOwnedSandbox(projectId: string): Promise<OwnedSandbox | AccessError> {
  const owned = await getOwnedProject(projectId);
  if ("error" in owned) return owned;

  const { data: session } = await owned.supabase
    .from("sandbox_sessions")
    .select("id,status,preview_url,preview_port,expires_at,sandbox_name,terminal_token_encrypted")
    .eq("project_id", projectId)
    .single();
  if (!session) return { error: "Sandbox not found for this project.", status: 404 };

  try {
    const sandbox = await getProjectSandbox(projectId);
    const candidate = `${SANDBOX_CWD}/${owned.project.repository_name}`;
    const rootResult = await sandbox.runCommand({ cmd: "realpath", args: ["-e", candidate], timeoutMs: 5_000 });
    if (rootResult.exitCode !== 0) return { error: "Project directory is unavailable.", status: 404 };
    const projectRoot = (await rootResult.stdout()).trim();
    await sandbox.extendTimeout(SANDBOX_TIMEOUT_MS);

    return {
      ...owned,
      session: session as SandboxSessionRow,
      sandbox,
      cwd: projectRoot,
    };
  } catch {
    return { error: "Could not connect to the project sandbox. It may have expired; start a new preview to recreate it.", status: 502 };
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


export const SAFE_PROJECT_FS_SCRIPT = String.raw`const fs = require("node:fs");
const c = fs.constants;
const [root, operation, relativePath, dataPath, maxBytesRaw] = process.argv.slice(2);
const parts = relativePath.split("/");
if (!parts.length || parts.some((part) => !part || part === "." || part === ".." || part.includes("\\\\0"))) process.exit(20);
const maxBytes = Number(maxBytesRaw || 1048576);
let rootFd;
let currentFd;
try {
  rootFd = fs.openSync(root, c.O_RDONLY | c.O_DIRECTORY | c.O_NOFOLLOW);
  currentFd = rootFd;
  for (const part of parts.slice(0, -1)) {
    const nextPath = "/proc/self/fd/" + currentFd + "/" + part;
    let nextFd;
    try {
      nextFd = fs.openSync(nextPath, c.O_RDONLY | c.O_DIRECTORY | c.O_NOFOLLOW);
    } catch (error) {
      if ((operation !== "write" && operation !== "create") || error.code !== "ENOENT") throw error;
      fs.mkdirSync(nextPath, { mode: 0o700 });
      nextFd = fs.openSync(nextPath, c.O_RDONLY | c.O_DIRECTORY | c.O_NOFOLLOW);
    }
    if (currentFd !== rootFd) fs.closeSync(currentFd);
    currentFd = nextFd;
  }
  const target = "/proc/self/fd/" + currentFd + "/" + parts[parts.length - 1];
  if (operation === "read") {
    const fd = fs.openSync(target, c.O_RDONLY | c.O_NOFOLLOW);
    try {
      const stat = fs.fstatSync(fd);
      if (!stat.isFile() || stat.size > maxBytes) process.exit(21);
      process.stdout.write(fs.readFileSync(fd).toString("base64"));
    } finally { fs.closeSync(fd); }
  } else if (operation === "write" || operation === "create") {
    const data = fs.readFileSync(dataPath);
    if (data.length > maxBytes) process.exit(22);
    const flags = c.O_WRONLY | c.O_CREAT | c.O_NOFOLLOW |
      (operation === "create" ? c.O_EXCL : c.O_TRUNC);
    const fd = fs.openSync(target, flags, 0o600);
    try {
      const stat = fs.fstatSync(fd);
      if (!stat.isFile()) process.exit(23);
      fs.writeFileSync(fd, data);
    } finally { fs.closeSync(fd); }
    process.stdout.write("OK");
  } else if (operation === "delete") {
    const fd = fs.openSync(target, c.O_RDONLY | c.O_NOFOLLOW);
    try { if (!fs.fstatSync(fd).isFile()) process.exit(24); }
    finally { fs.closeSync(fd); }
    fs.unlinkSync(target);
    process.stdout.write("OK");
  } else {
    process.exit(25);
  }
} catch (error) {
  process.stderr.write(String(error && error.code || "SAFE_FS_ERROR"));
  process.exitCode = 1;
} finally {
  if (currentFd !== undefined && currentFd !== rootFd) fs.closeSync(currentFd);
  if (rootFd !== undefined) fs.closeSync(rootFd);
}
`;

async function runSafeProjectFileOperation(
  sandbox: Awaited<ReturnType<typeof getProjectSandbox>>,
  projectRoot: string,
  operation: "read" | "write" | "create" | "delete",
  relativePath: string,
  content?: Buffer,
  maxBytes = 1024 * 1024,
): Promise<Buffer | null> {
  const safePath = safeProjectPath(relativePath);
  if (!safePath) throw new Error("Invalid project path.");

  const nonce = randomUUID();
  const scriptPath = `/tmp/repo-preview-safe-fs-${nonce}.cjs`;
  const dataPath = content ? `/tmp/repo-preview-safe-data-${nonce}` : "";
  const files = [{ path: scriptPath, content: Buffer.from(SAFE_PROJECT_FS_SCRIPT, "utf8") }];
  if (content) files.push({ path: dataPath, content: Buffer.from(content) });
  await sandbox.writeFiles(files);

  try {
    const result = await sandbox.runCommand({
      cmd: "node",
      args: [scriptPath, projectRoot, operation, safePath, dataPath, String(maxBytes)],
      timeoutMs: 10_000,
    });
    if (result.exitCode !== 0) return null;
    if (operation === "read") {
      const encoded = (await result.stdout()).trim();
      return Buffer.from(encoded, "base64");
    }
    return Buffer.from("OK");
  } finally {
    await sandbox.runCommand({
      cmd: "rm",
      args: ["-f", "--", scriptPath, ...(dataPath ? [dataPath] : [])],
      timeoutMs: 5_000,
    }).catch(() => undefined);
  }
}

export async function readProjectFile(
  sandbox: Awaited<ReturnType<typeof getProjectSandbox>>,
  projectRoot: string,
  relativePath: string,
  maxBytes = 1024 * 1024,
) {
  return runSafeProjectFileOperation(sandbox, projectRoot, "read", relativePath, undefined, maxBytes);
}

export async function writeProjectFile(
  sandbox: Awaited<ReturnType<typeof getProjectSandbox>>,
  projectRoot: string,
  relativePath: string,
  content: Buffer,
  createOnly = false,
  maxBytes = 1024 * 1024,
) {
  return runSafeProjectFileOperation(sandbox, projectRoot, createOnly ? "create" : "write", relativePath, content, maxBytes);
}

export async function deleteProjectFile(
  sandbox: Awaited<ReturnType<typeof getProjectSandbox>>,
  projectRoot: string,
  relativePath: string,
) {
  return runSafeProjectFileOperation(sandbox, projectRoot, "delete", relativePath);
}
