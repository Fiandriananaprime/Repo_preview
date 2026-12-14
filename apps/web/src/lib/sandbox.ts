import { createHash } from "node:crypto";
import { Sandbox } from "@vercel/sandbox";

export const SANDBOX_CWD = "/vercel/sandbox";
export const PREVIEW_PORT = 3000;
export const PREVIEW_PORTS = [3000, 4173, 4200, 4321, 5000, 5173, 8000, 8080, 8787];
export const SANDBOX_TIMEOUT_MS = 30 * 60 * 1000;
export const PREVIEW_IDLE_TIMEOUT_MS = 20 * 60 * 1000;

export function previewSandboxName(projectId: string, previewKey: string) {
  const digest = createHash("sha256").update(`${projectId}:${previewKey}`).digest("hex").slice(0, 24);
  return `rpv-${digest}`;
}

export function sandboxName(projectId: string) {
  return `rp-${projectId.replaceAll("-", "").slice(0, 24)}`;
}

export async function getProjectSandbox(projectId: string) {
  return Sandbox.get({ name: sandboxName(projectId) });
}

export function maxActivePreviewsPerUser() {
  const configured = Number(process.env.MAX_ACTIVE_PREVIEWS_PER_USER ?? 2);
  return Number.isFinite(configured) ? Math.max(1, Math.min(3, Math.floor(configured))) : 2;
}

export function positiveSandboxLimit(name: string, fallback: number, maximum: number) {
  const configured = Number(process.env[name] ?? fallback);
  return Number.isFinite(configured) && configured >= 1
    ? Math.min(maximum, Math.floor(configured))
    : fallback;
}

/**
 * Extends a sandbox session, but never fails the request when the plan's
 * maximum runtime is already reached.
 *
 * Vercel Sandbox adds the duration to the live session, so a later extension
 * can go past the limit (45 minutes on the Hobby plan) and the API refuses it.
 * A refused extension only means the sandbox keeps its current deadline.
 */
export async function extendSandboxTimeout(sandbox: Sandbox, duration = SANDBOX_TIMEOUT_MS) {
  for (const attempt of [duration, 10 * 60 * 1000, 2 * 60 * 1000]) {
    try {
      await sandbox.extendTimeout(attempt);
      return true;
    } catch {
      // The sandbox may already be at the maximum runtime for this plan.
    }
  }
  return false;
}

/**
 * Makes sure the sandbox work directory exists.
 *
 * The Sandbox SDK runs commands in /vercel/sandbox by default. When a sandbox
 * is recreated without its files, that directory is missing and every command
 * fails with "chdir /vercel/sandbox: no such file or directory". Commands that
 * only need the directory itself must run from "/".
 */
export async function ensureSandboxRoot(sandbox: Sandbox) {
  const result = await sandbox.runCommand({
    cmd: "mkdir",
    args: ["-p", SANDBOX_CWD],
    cwd: "/",
    timeoutMs: 5_000,
  });
  return result.exitCode === 0;
}

type RepositorySource = {
  owner: string;
  name: string;
  branch: string;
  token?: string;
};

/**
 * Returns the project directory inside the sandbox, and clones the repository
 * when the persistent sandbox no longer has it.
 *
 * A persistent sandbox keeps its files, but it can be recreated, and an earlier
 * clone can fail. Commands that use the project directory must therefore check
 * it first; otherwise Vercel answers "chdir ...: no such file or directory".
 */
export async function ensureRepositoryDirectory(sandbox: Sandbox, repository: RepositorySource) {
  await ensureSandboxRoot(sandbox);
  const directory = `${SANDBOX_CWD}/${repository.name}`;
  const existing = await sandbox.runCommand({ cmd: "realpath", args: ["-e", directory], cwd: "/", timeoutMs: 5_000 });
  if (existing.exitCode === 0) return directory;

  await sandbox.update({ networkPolicy: repositoryNetworkPolicy });
  try {
    const basic = repository.token
      ? Buffer.from(`x-access-token:${repository.token}`).toString("base64")
      : null;
    const clone = await sandbox.runCommand({
      cmd: "git",
      args: [
        "clone",
        "--depth=1",
        "--branch",
        repository.branch,
        `https://github.com/${repository.owner}/${repository.name}.git`,
        directory,
      ],
      cwd: SANDBOX_CWD,
      env: basic
        ? {
            GIT_TERMINAL_PROMPT: "0",
            GIT_CONFIG_COUNT: "1",
            GIT_CONFIG_KEY_0: "http.https://github.com/.extraheader",
            GIT_CONFIG_VALUE_0: `AUTHORIZATION: basic ${basic}`,
          }
        : { GIT_TERMINAL_PROMPT: "0" },
      timeoutMs: 45_000,
    });
    return clone.exitCode === 0 ? directory : null;
  } finally {
    await sandbox.update({ networkPolicy: "deny-all" }).catch(() => undefined);
  }
}

export async function waitForSandboxPort(sandbox: Sandbox, port: number, attempts = 12) {
  if (!PREVIEW_PORTS.includes(port)) return false;
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    const probe = await sandbox.runCommand({
      cmd: "node",
      args: [
        "-e",
        `fetch("http://127.0.0.1:${port}", { signal: AbortSignal.timeout(1200) }).then(() => process.exit(0)).catch(() => process.exit(1))`,
      ],
      timeoutMs: 2_000,
    });
    if (probe.exitCode === 0) return true;
    await new Promise((resolve) => setTimeout(resolve, 800));
  }
  return false;
}

export const repositoryNetworkPolicy = {
  allow: [
    "github.com",
    "*.github.com",
    "*.githubusercontent.com",
    "codeload.github.com",
    "registry.npmjs.org",
    "*.npmjs.org",
    "registry.yarnpkg.com",
    "*.yarnpkg.com",
    "nodejs.org",
    "*.nodejs.org",
    "pypi.org",
    "*.pypi.org",
    "files.pythonhosted.org",
  ],
};

/**
 * Network policy used while a preview runs.
 *
 * Most applications fetch data at runtime (APIs, fonts, images), so the default
 * allows outbound traffic. Set PREVIEW_NETWORK_POLICY to "deny-all" or
 * "repository" for a stricter setup; the app then works offline only.
 */
export function previewNetworkPolicy() {
  const configured = (process.env.PREVIEW_NETWORK_POLICY ?? "allow-all").trim().toLowerCase();
  if (configured === "deny-all") return "deny-all" as const;
  if (configured === "repository") return repositoryNetworkPolicy;
  return "allow-all" as const;
}

export const screenshotNetworkPolicy = {
  allow: [
    "registry.npmjs.org",
    "cdn.playwright.dev",
    "playwright.download.prss.microsoft.com",
    "playwright.azureedge.net",
  ],
};

/**
 * Turns a Sandbox API failure into a message the user can act on.
 *
 * The API reason is kept in the message: "check the configuration" alone hides
 * the real cause, for example a plan limit or an existing sandbox name.
 */
export function describeSandboxError(error: unknown) {
  const message = error instanceof Error ? error.message.trim() : "";
  const normalized = message.toLowerCase();
  if (!message) {
    return "Could not create the isolated repository sandbox. Check the Vercel Sandbox configuration and try again.";
  }
  if (normalized.includes("snapshot") && (normalized.includes("storage") || normalized.includes("usage limit"))) {
    return `Vercel Snapshots Storage is full for this plan: ${message} Delete unused Sandboxes in the Vercel dashboard, because each one keeps its snapshot, or upgrade the plan. Then retry the import.`;
  }
  if (normalized.includes("maximum") || normalized.includes("limit") || normalized.includes("quota")) {
    return `Vercel Sandbox limit reached: ${message}. Stop another preview, or wait until a running sandbox expires, then retry the import.`;
  }
  if (normalized.includes("already exists") || normalized.includes("conflict")) {
    return `A Sandbox with this name already exists: ${message}. Delete that Sandbox in Vercel, then retry the import.`;
  }
  if (normalized.includes("unauthorized") || normalized.includes("forbidden") || normalized.includes("credential") || normalized.includes("token")) {
    return `Vercel refused access to Sandbox: ${message}. Verify the Vercel Sandbox credentials of this deployment.`;
  }
  return `Could not create the isolated repository sandbox: ${message}`;
}
