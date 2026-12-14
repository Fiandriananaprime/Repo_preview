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

export const screenshotNetworkPolicy = {
  allow: [
    "registry.npmjs.org",
    "cdn.playwright.dev",
    "playwright.download.prss.microsoft.com",
    "playwright.azureedge.net",
  ],
};
