import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { readBoundedJson } from "@/lib/read-bounded-json";
import { Sandbox } from "@vercel/sandbox";
import { decryptEnvironmentRows, decryptEnvironmentValue, encryptEnvironmentValue } from "@/lib/env-secrets";
import { detectRuntime } from "@/lib/runtime";
import { getOwnedProject } from "@/lib/project-sandbox";
import { getGithubInstallationToken } from "@/lib/github-app";
import { recordPreviewUsage, writeProjectNotification } from "@/lib/project-telemetry";
import { allowRequest } from "@/lib/request-guard";
import {
  ensureRepositoryDirectory,
  extendSandboxTimeout,
  PREVIEW_IDLE_TIMEOUT_MS,
  positiveSandboxLimit,
  previewNetworkPolicy,
  repositoryNetworkPolicy,
  waitForSandboxPort,
} from "@/lib/sandbox";
import { TERMINAL_PORT, TERMINAL_SERVER_SOURCE } from "@/lib/terminal-server-source";

export const runtime = "nodejs";
export const maxDuration = 60;

function shellQuote(value: string) {
  return `'${value.replaceAll("'", "'\\''")}'`;
}

export async function POST(request: Request, context: { params: Promise<{ id: string; previewId: string }> }) {
  const { id, previewId } = await context.params;
  const access = await getOwnedProject(id);
  if ("error" in access) return NextResponse.json({ error: access.error }, { status: access.status });
  if (!/^[0-9a-f-]{36}$/i.test(previewId)) return NextResponse.json({ error: "Invalid preview id." }, { status: 400 });
  if (!(await allowRequest(access.userId, "branch-preview-restart", 5, 60_000))) {
    return NextResponse.json({ error: "Too many branch preview restart requests." }, { status: 429 });
  }

  const parsed = await readBoundedJson<{ reinstallDependencies?: unknown }>(request, 8_192);
  if (!parsed.ok && parsed.reason === "too_large") return NextResponse.json({ error: "Request body is too large." }, { status: 413 });
  const body = parsed.ok ? parsed.data : {};
  if (body.reinstallDependencies !== undefined && typeof body.reinstallDependencies !== "boolean") {
    return NextResponse.json({ error: "reinstallDependencies must be a boolean." }, { status: 400 });
  }

  const { data: preview, error: previewError } = await access.supabase
    .from("project_previews")
    .select("id,sandbox_name,status,preview_url,preview_port,expires_at,terminal_token_encrypted,source_ref")
    .eq("project_id", id)
    .eq("id", previewId)
    .single();
  if (previewError || !preview) return NextResponse.json({ error: "Branch preview not found." }, { status: 404 });
  if (preview.status === "expired") {
    return NextResponse.json({ error: "This Sandbox has expired and was deleted. Create a new branch preview from the list." }, { status: 410 });
  }

  const { data: environmentRows, error: envError } = await access.supabase
    .from("project_environment_variables")
    .select("name,encrypted_value")
    .eq("project_id", id);
  if (envError) return NextResponse.json({ error: "Could not load project environment variables." }, { status: 500 });

  let projectEnv: Record<string, string>;
  try { projectEnv = decryptEnvironmentRows(environmentRows ?? []); }
  catch { return NextResponse.json({ error: "Could not decrypt project environment variables. Verify ENV_ENCRYPTION_KEY." }, { status: 503 }); }

  let sandbox: Sandbox | null = null;
  try {
    sandbox = await Sandbox.get({ name: preview.sandbox_name });
    const resumed = await sandbox.runCommand({ cmd: "true", args: [], timeoutMs: 5_000 });
    if (resumed.exitCode !== 0) throw new Error("Could not resume the branch Sandbox.");
    await extendSandboxTimeout(sandbox);
    await sandbox.update({ networkPolicy: "deny-all" });

    const directory = await ensureRepositoryDirectory(sandbox, {
      owner: access.project.repository_owner,
      name: access.project.repository_name,
      branch: access.project.default_branch,
      token: access.project.is_private ? (await getGithubInstallationToken(access.userId))?.token : undefined,
    });
    if (!directory) throw new Error("Could not clone this repository into its Sandbox. Check that the repository is public, or reconnect the GitHub App for private repositories.");
    const [manifest, requirements, pyproject] = await Promise.all([
      sandbox.runCommand({ cmd: "cat", args: ["package.json"], cwd: directory, timeoutMs: 5_000 }),
      sandbox.runCommand({ cmd: "cat", args: ["requirements.txt"], cwd: directory, timeoutMs: 5_000 }),
      sandbox.runCommand({ cmd: "cat", args: ["pyproject.toml"], cwd: directory, timeoutMs: 5_000 }),
    ]);
    const listing = await sandbox.runCommand({
      cmd: "find",
      args: [".", "-maxdepth", "3", "-type", "f", "-not", "-path", "./node_modules/*", "-not", "-path", "./.git/*", "-printf", "%p\\n"],
      cwd: directory,
      timeoutMs: 5_000,
    });
    if (listing.exitCode !== 0) throw new Error("Could not inspect project files.");
    const fileNames = (await listing.stdout()).split("\n").map((name) => name.trim().replace(/^\.\//, "")).filter(Boolean);
    const runtimeConfig = detectRuntime({
      packageJson: manifest.exitCode === 0 ? await manifest.stdout() : "",
      requirementsText: requirements.exitCode === 0 ? await requirements.stdout() : "",
      pyprojectText: pyproject.exitCode === 0 ? await pyproject.stdout() : "",
      fileNames,
    });
    if (!runtimeConfig) throw new Error("No supported Node.js or Python project entry point was found.");

    if (body.reinstallDependencies === true) {
      await sandbox.update({ networkPolicy: repositoryNetworkPolicy });
      try {
        const install = await sandbox.runCommand({
          cmd: runtimeConfig.installCommand,
          args: runtimeConfig.installArgs,
          cwd: directory,
          timeoutMs: 45_000,
        });
        if (install.exitCode !== 0) throw new Error((await install.stderr()).slice(-1_500) || "Dependency installation failed.");
      } finally {
        await sandbox.update({ networkPolicy: "deny-all" });
      }
    }

    const usage = await sandbox.runCommand({ cmd: "du", args: ["-sm", "--exclude=.git", "."], cwd: directory, timeoutMs: 10_000 });
    const usageMb = Number((await usage.stdout()).trim().split(/\s+/)[0]);
    const storageLimitMb = positiveSandboxLimit("MAX_SANDBOX_STORAGE_MB", 1024, 4096);
    if (usage.exitCode !== 0 || !Number.isFinite(usageMb) || usageMb > storageLimitMb) {
      throw new Error(`Installed project exceeds the ${storageLimitMb} MB storage limit.`);
    }

    // A running preview keeps serving, so restore its outbound access after install.
    await sandbox.update({ networkPolicy: previewNetworkPolicy() });

    const port = runtimeConfig.port;
    const previewReady = await waitForSandboxPort(sandbox, port, 2);
    if (!previewReady) {
      const command = [runtimeConfig.runCommand, ...runtimeConfig.runArgs].map(shellQuote).join(" ");
      const launch = await sandbox.runCommand({
        cmd: "bash",
        args: ["-lc", `if [ -f /tmp/repo-preview-preview.pid ]; then kill "$(cat /tmp/repo-preview-preview.pid)" 2>/dev/null || true; fi; sleep 1; nohup ${command} > /tmp/repo-preview-preview.log 2>&1 < /dev/null & echo $! > /tmp/repo-preview-preview.pid`],
        cwd: directory,
        env: { ...projectEnv, HOST: "0.0.0.0", HOSTNAME: "0.0.0.0", PORT: String(port), ...(runtimeConfig.kind === "python" ? { PYTHONPATH: directory } : {}) },
        detached: true,
        timeoutMs: 10_000,
      });
      if (launch.exitCode !== 0) throw new Error("Could not start the branch preview process.");
    }

    let terminalToken: string | null = null;
    if (preview.terminal_token_encrypted) {
      try { terminalToken = decryptEnvironmentValue(preview.terminal_token_encrypted); }
      catch { terminalToken = null; }
    }

    const terminalReady = await waitForSandboxPort(sandbox, TERMINAL_PORT, 2);
    if (!terminalReady) {
      terminalToken = randomBytes(32).toString("base64url");
      await sandbox.writeFiles([{
        path: "/tmp/repo-preview-terminal-server.cjs",
        content: Buffer.from(TERMINAL_SERVER_SOURCE, "utf8"),
      }]);
      const terminalLaunch = await sandbox.runCommand({
        cmd: "node",
        args: ["/tmp/repo-preview-terminal-server.cjs", terminalToken, String(TERMINAL_PORT), directory],
        env: { REPO_PREVIEW_ORIGIN: new URL(request.url).origin },
        detached: true,
        timeoutMs: 5_000,
      });
      if (terminalLaunch.exitCode !== 0) throw new Error("Could not start the branch terminal.");
    } else if (!terminalToken) {
      throw new Error("The existing branch terminal is running but its token cannot be decrypted. Check ENV_ENCRYPTION_KEY.");
    }

    const [readyPreview, readyTerminal] = await Promise.all([
      waitForSandboxPort(sandbox, port, 6),
      waitForSandboxPort(sandbox, TERMINAL_PORT, 6),
    ]);
    if (!readyPreview || !readyTerminal || !terminalToken) {
      throw new Error("The branch preview or terminal did not become ready.");
    }

    let encryptedToken: string;
    try { encryptedToken = encryptEnvironmentValue(terminalToken); }
    catch { return NextResponse.json({ error: "Set ENV_ENCRYPTION_KEY before restarting branch previews." }, { status: 503 }); }

    const previewUrl = sandbox.domain(port);
    const expiresAt = new Date(Date.now() + PREVIEW_IDLE_TIMEOUT_MS).toISOString();
    const { error: updateError } = await access.supabase.from("project_previews").update({
      status: "running",
      preview_url: previewUrl,
      preview_port: port,
      expires_at: expiresAt,
      terminal_token_encrypted: encryptedToken,
    }).eq("id", previewId).eq("project_id", id);
    if (updateError) throw new Error("Preview processes started but database status could not be updated.");
    await writeProjectNotification(access.supabase, { ownerId: access.userId, projectId: id, previewId, type: "preview_started", title: "Branch preview restarted", message: `Branch preview ${preview.source_ref ?? previewId} is running again.` });
    await recordPreviewUsage(access.supabase, { ownerId: access.userId, projectId: id, previewId, kind: "branch", event: "started" });

    return NextResponse.json({
      restarted: true,
      preview: { id: previewId, preview_url: previewUrl, preview_port: port, status: "running", expires_at: expiresAt },
      framework: runtimeConfig.framework,
      packageManager: runtimeConfig.packageManager,
    });
  } catch (error) {
    await sandbox?.update({ networkPolicy: "deny-all" }).catch(() => undefined);
    const message = error instanceof Error ? error.message : "Could not restart this branch preview.";
    await writeProjectNotification(access.supabase, { ownerId: access.userId, projectId: id, previewId, type: "preview_failed", title: "Branch preview restart failed", message });
    await recordPreviewUsage(access.supabase, { ownerId: access.userId, projectId: id, previewId, kind: "branch", event: "failed" });
    return NextResponse.json({ error: message.slice(0, 1_500) }, { status: 502 });
  }
}
