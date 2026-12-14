import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { Sandbox } from "@vercel/sandbox";
import { createClient } from "@/lib/supabase/server";
import { decryptEnvironmentRows, encryptEnvironmentValue } from "@/lib/env-secrets";
import { detectRuntime } from "@/lib/runtime";
import { allowRequest } from "@/lib/request-guard";
import { reservePreviewSlot, releasePreviewSlot } from "@/lib/preview-reservations";
import { getGithubInstallationToken } from "@/lib/github-app";
import { recordPreviewUsage, writeProjectNotification } from "@/lib/project-telemetry";
import { TERMINAL_PORT, TERMINAL_SERVER_SOURCE } from "@/lib/terminal-server-source";
import {
  ensureRepositoryDirectory,
  ensureSandboxRoot,
  extendSandboxTimeout,
  getProjectSandbox,
  PREVIEW_IDLE_TIMEOUT_MS,
  PREVIEW_PORTS,
  maxActivePreviewsPerUser,
  positiveSandboxLimit,
  previewNetworkPolicy,
  repositoryNetworkPolicy,
  sandboxName,
  SANDBOX_CWD,
  SANDBOX_TIMEOUT_MS,
  waitForSandboxPort,
} from "@/lib/sandbox";

export const runtime = "nodejs";
// A dependency install for a medium project needs more than one minute.
export const maxDuration = 240;

class PreviewStartupError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

function shellQuote(value: string) {
  return `'${value.replaceAll("'", "'\\''")}'`;
}

// Dependencies and build output must not count as repository source files.
const SOURCE_SIZE_ARGS = [
  "-sm",
  "--exclude=.git",
  "--exclude=node_modules",
  "--exclude=.next",
  "--exclude=dist",
  "--exclude=build",
  "--exclude=coverage",
  "--exclude=.turbo",
  "--exclude=.venv",
  "--exclude=venv",
  "--exclude=__pycache__",
  ".",
];

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: "Invalid project id." }, { status: 400 });

  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getClaims();
  const userId = auth?.claims?.sub;
  if (authError || typeof userId !== "string") return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (!(await allowRequest(userId, "preview", 5, 60_000))) {
    return NextResponse.json({ error: "Too many preview start attempts. Wait a minute and try again." }, { status: 429 });
  }

  const { data: project, error: projectError } = await supabase
    .from("projects")
    .select("id,name,repository_name,repository_owner,default_branch,owner_id,is_private")
    .eq("id", id)
    .single();
  if (projectError || !project) return NextResponse.json({ error: "Project not found." }, { status: 404 });

  const { data: session, error: sessionError } = await supabase
    .from("sandbox_sessions")
    .select("id,sandbox_name,status,preview_url,preview_port,expires_at,terminal_token_encrypted")
    .eq("project_id", id)
    .single();
  if (sessionError || !session) return NextResponse.json({ error: "Sandbox not found for this project. Re-import the repository." }, { status: 404 });

  if (session.status === "running" && session.preview_url && session.preview_port && session.expires_at && new Date(session.expires_at).getTime() > Date.now()) {
    try {
      const existingSandbox = await getProjectSandbox(id);
      const previewReady = await waitForSandboxPort(existingSandbox, session.preview_port, 2);
      const terminalReady = previewReady && session.terminal_token_encrypted
        ? await waitForSandboxPort(existingSandbox, TERMINAL_PORT, 2)
        : false;
      if (previewReady && terminalReady) {
        await extendSandboxTimeout(existingSandbox);
        await existingSandbox.update({ networkPolicy: previewNetworkPolicy() }).catch(() => undefined);
        return NextResponse.json({
          previewUrl: session.preview_url,
          status: "running",
          port: session.preview_port,
          expiresAt: session.expires_at,
        });
      }
    } catch {
      // Recreate the processes below. Persistent Sandboxes retain files, not processes.
    }
  }

  const activeSince = new Date().toISOString();
  await supabase.from("sandbox_sessions").update({
    status: "expired",
    preview_url: null,
    preview_port: null,
    terminal_token_encrypted: null,
    expires_at: null,
    stopped_at: activeSince,
  }).eq("status", "running").lt("expires_at", activeSince);

  const { data: environmentRows, error: envError } = await supabase
    .from("project_environment_variables")
    .select("name,encrypted_value")
    .eq("project_id", id);
  if (envError) return NextResponse.json({ error: "Could not load project environment variables. Apply the project console migration first." }, { status: 500 });

  let projectEnv: Record<string, string>;
  try { projectEnv = decryptEnvironmentRows(environmentRows ?? []); }
  catch {
    return NextResponse.json({ error: "Could not decrypt project environment variables. Verify ENV_ENCRYPTION_KEY." }, { status: 503 });
  }

  const terminalToken = randomBytes(32).toString("base64url");
  let encryptedTerminalToken: string;
  try { encryptedTerminalToken = encryptEnvironmentValue(terminalToken); }
  catch { return NextResponse.json({ error: "Set ENV_ENCRYPTION_KEY before starting previews. Generate it with: openssl rand -base64 32" }, { status: 503 }); }

  const reservation = await reservePreviewSlot(supabase, maxActivePreviewsPerUser());
  if (!reservation.reservationId) {
    return NextResponse.json({
      error: reservation.error === "limit"
        ? `You can run at most ${maxActivePreviewsPerUser()} active previews across all projects and branches. Stop another preview first.`
        : "Could not reserve an active preview slot. Apply the atomic preview reservation migration first.",
    }, { status: reservation.error === "limit" ? 429 : 500 });
  }

  let sandbox: Sandbox | null = null;
  await supabase.from("sandbox_sessions").update({ status: "starting", startup_stage: "preparing" }).eq("id", session.id);
  try {
    try {
      sandbox = await getProjectSandbox(id);
    } catch {
      const config = {
        name: sandboxName(id),
        image: "vercel/sandbox/universal",
        ports: PREVIEW_PORTS,
        networkPolicy: repositoryNetworkPolicy,
        persistent: true,
        timeout: SANDBOX_TIMEOUT_MS,
        resources: { vcpus: 1 as const },
        tags: { app: "repo-preview", projectId: id, ownerId: userId },
      };
      if (project.is_private) {
        const installation = await getGithubInstallationToken(userId);
        if (!installation?.token) return NextResponse.json({ error: "Reconnect the GitHub App to recreate this private repository Sandbox." }, { status: 403 });
        sandbox = await Sandbox.create(config);
        const basic = Buffer.from(`x-access-token:${installation.token}`).toString("base64");
        const clone = await sandbox.runCommand({
          cmd: "git",
          args: ["clone", "--depth=1", "--branch", project.default_branch, `https://github.com/${project.repository_owner}/${project.repository_name}.git`, `${SANDBOX_CWD}/${project.repository_name}`],
          cwd: SANDBOX_CWD,
          env: {
            GIT_TERMINAL_PROMPT: "0",
            GIT_CONFIG_COUNT: "1",
            GIT_CONFIG_KEY_0: "http.https://github.com/.extraheader",
            GIT_CONFIG_VALUE_0: `AUTHORIZATION: basic ${basic}`,
          },
          timeoutMs: 60_000,
        });
        if (clone.exitCode !== 0) {
          await sandbox.delete().catch(() => undefined);
          return NextResponse.json({ error: "Could not clone the private repository. Verify the GitHub App installation permissions." }, { status: 502 });
        }
      } else {
        sandbox = await Sandbox.create({
          ...config,
          source: {
            type: "git",
            url: `https://github.com/${project.repository_owner}/${project.repository_name}.git`,
            revision: project.default_branch,
            depth: 1,
          },
        });
      }
    }

    await ensureSandboxRoot(sandbox);
    const resumed = await sandbox.runCommand({ cmd: "true", args: [], timeoutMs: 5_000 });
    if (resumed.exitCode !== 0) throw new PreviewStartupError("Could not resume this project Sandbox.", 502);
    await extendSandboxTimeout(sandbox);
    await sandbox.update({ networkPolicy: "deny-all" });
    await supabase.from("sandbox_sessions").update({ startup_stage: "cloning" }).eq("id", session.id);
    const projectDirectory = await ensureRepositoryDirectory(sandbox, {
      owner: project.repository_owner,
      name: project.repository_name,
      branch: project.default_branch,
      token: project.is_private ? (await getGithubInstallationToken(userId))?.token : undefined,
    });
    if (!projectDirectory) {
      throw new PreviewStartupError("Could not clone this repository into its Sandbox. Check that the repository is public, or reconnect the GitHub App for private repositories.", 502);
    }
    const [manifestResult, requirementsResult, pyprojectResult] = await Promise.all([
      sandbox.runCommand({ cmd: "cat", args: ["package.json"], cwd: projectDirectory, timeoutMs: 5_000 }),
      sandbox.runCommand({ cmd: "cat", args: ["requirements.txt"], cwd: projectDirectory, timeoutMs: 5_000 }),
      sandbox.runCommand({ cmd: "cat", args: ["pyproject.toml"], cwd: projectDirectory, timeoutMs: 5_000 }),
    ]);

    const listing = await sandbox.runCommand({
      cmd: "find",
      args: [".", "-maxdepth", "3", "-type", "f", "-not", "-path", "./node_modules/*", "-not", "-path", "./.git/*", "-printf", "%p\\n"],
      cwd: projectDirectory,
      timeoutMs: 5_000,
    });
    if (listing.exitCode !== 0) throw new PreviewStartupError("Could not inspect the repository root.", 502);
    const fileNames = (await listing.stdout()).split("\n").map((name) => name.trim().replace(/^\.\//, "")).filter(Boolean);
    const runtimeConfig = detectRuntime({
      packageJson: manifestResult.exitCode === 0 ? await manifestResult.stdout() : "",
      requirementsText: requirementsResult.exitCode === 0 ? await requirementsResult.stdout() : "",
      pyprojectText: pyprojectResult.exitCode === 0 ? await pyprojectResult.stdout() : "",
      fileNames,
    });
    if (!runtimeConfig) {
      throw new PreviewStartupError("No supported Node.js or Python project entry point was found.", 422);
    }

    const sourceSize = await sandbox.runCommand({ cmd: "du", args: SOURCE_SIZE_ARGS, cwd: projectDirectory, timeoutMs: 10_000 });
    const sourceSizeMb = Number((await sourceSize.stdout()).trim().split(/\s+/)[0]);
    const sourceLimitMb = positiveSandboxLimit("MAX_PROJECT_SOURCE_MB", 250, 1000);
    if (sourceSize.exitCode !== 0 || !Number.isFinite(sourceSizeMb) || sourceSizeMb > sourceLimitMb) {
      throw new PreviewStartupError(`Repository files exceed the ${sourceLimitMb} MB source limit. Dependencies are not counted; remove large assets from the repository.`, 413);
    }

    let install;
    await supabase.from("sandbox_sessions").update({ startup_stage: "installing" }).eq("id", session.id);
    await sandbox.update({ networkPolicy: repositoryNetworkPolicy });
    try {
      install = await sandbox.runCommand({
        cmd: runtimeConfig.installCommand,
        args: runtimeConfig.installArgs,
        cwd: projectDirectory,
        timeoutMs: 120_000,
      });
      if (install.exitCode !== 0 && runtimeConfig.installCommand === "npm") {
        // npm ci refuses a lockfile that is out of sync with package.json.
        install = await sandbox.runCommand({
          cmd: "npm",
          args: ["install", "--no-audit", "--no-fund", "--legacy-peer-deps"],
          cwd: projectDirectory,
          timeoutMs: 120_000,
        });
      }
    } finally {
      await sandbox.update({ networkPolicy: "deny-all" });
    }
    if (install.exitCode !== 0) {
      // npm writes the reason first, then its long help text.
      const output = `${await install.stderr()}\n${await install.stdout()}`.trim();
      throw new PreviewStartupError(`Dependency installation failed with ${runtimeConfig.packageManager}: ${output.slice(0, 1_500) || "non-zero exit code"}`, 422);
    }
    const diskUsage = await sandbox.runCommand({ cmd: "du", args: ["-sm", "--exclude=.git", "."], cwd: projectDirectory, timeoutMs: 10_000 });
    const diskUsageMb = Number((await diskUsage.stdout()).trim().split(/\s+/)[0]);
    const storageLimitMb = positiveSandboxLimit("MAX_SANDBOX_STORAGE_MB", 1024, 4096);
    if (diskUsage.exitCode !== 0 || !Number.isFinite(diskUsageMb) || diskUsageMb > storageLimitMb) {
      throw new PreviewStartupError(`Installed project exceeds the ${storageLimitMb} MB sandbox storage limit.`, 413);
    }

    await supabase.from("sandbox_sessions").update({ startup_stage: "starting" }).eq("id", session.id);
    await sandbox.update({ networkPolicy: previewNetworkPolicy() });
    const launchCommand = [runtimeConfig.runCommand, ...runtimeConfig.runArgs].map(shellQuote).join(" ");
    const launchScript = `mkdir -p /tmp && nohup ${launchCommand} > /tmp/repo-preview-preview.log 2>&1 < /dev/null & echo $! > /tmp/repo-preview-preview.pid`;
    await sandbox.runCommand({
      cmd: "bash",
      args: ["-lc", launchScript],
      cwd: projectDirectory,
      env: { ...projectEnv, HOST: "0.0.0.0", HOSTNAME: "0.0.0.0", PORT: String(runtimeConfig.port), ...(runtimeConfig.kind === "python" ? { PYTHONPATH: projectDirectory } : {}) },
      detached: true,
      timeoutMs: 10_000,
    });

    await sandbox.writeFiles([{ path: "/tmp/repo-preview-terminal-server.cjs", content: Buffer.from(TERMINAL_SERVER_SOURCE, "utf8") }]);
    await sandbox.runCommand({
      cmd: "node",
      args: ["/tmp/repo-preview-terminal-server.cjs", terminalToken, String(TERMINAL_PORT), projectDirectory],
      env: { REPO_PREVIEW_ORIGIN: new URL(_request.url).origin },
      detached: true,
      timeoutMs: 5_000,
    });

    await supabase.from("sandbox_sessions").update({ startup_stage: "checking" }).eq("id", session.id);
    const previewReady = await waitForSandboxPort(sandbox, runtimeConfig.port);
    const terminalReady = previewReady && await waitForSandboxPort(sandbox, TERMINAL_PORT, 6);
    if (!previewReady || !terminalReady) {
      await sandbox.stop().catch(() => undefined);
      await supabase.from("sandbox_sessions").update({
        status: "failed",
        startup_stage: null,
        preview_url: null,
        preview_port: null,
        terminal_token_encrypted: null,
        stopped_at: new Date().toISOString(),
      }).eq("id", session.id);
      return NextResponse.json({ error: "The preview or interactive terminal did not become ready. Check its logs and try again." }, { status: 502 });
    }

    const previewUrl = sandbox.domain(runtimeConfig.port);
    const expiresAt = new Date(Date.now() + PREVIEW_IDLE_TIMEOUT_MS).toISOString();
    const { error: updateError } = await supabase.from("sandbox_sessions").update({
      status: "running",
      startup_stage: null,
      preview_url: previewUrl,
      preview_port: runtimeConfig.port,
      terminal_token_encrypted: encryptedTerminalToken,
      started_at: new Date().toISOString(),
      stopped_at: null,
      expires_at: expiresAt,
    }).eq("id", session.id);
    if (updateError) throw new PreviewStartupError("Preview started but its status could not be saved. Refresh the workspace.", 500);

    await writeProjectNotification(supabase, { ownerId: userId, projectId: id, type: "preview_started", title: "Preview started", message: `${project.name} is now running on port ${runtimeConfig.port}.` });
    await recordPreviewUsage(supabase, { ownerId: userId, projectId: id, kind: "main", event: "started" });
    return NextResponse.json({
      previewUrl,
      status: "running",
      port: runtimeConfig.port,
      framework: runtimeConfig.framework,
      packageManager: runtimeConfig.packageManager,
      script: runtimeConfig.script,
      expiresAt,
    });
  } catch (error) {
    if (sandbox) {
      await sandbox.update({ networkPolicy: "deny-all" }).catch(() => undefined);
      await sandbox.stop().catch(() => undefined);
    }
    await supabase.from("sandbox_sessions").update({
      status: "failed",
      startup_stage: null,
      preview_url: null,
      preview_port: null,
      terminal_token_encrypted: null,
      stopped_at: new Date().toISOString(),
      expires_at: null,
    }).eq("id", session.id);
    await writeProjectNotification(supabase, { ownerId: userId, projectId: id, type: "preview_failed", title: "Preview failed to start", message: error instanceof Error ? error.message.slice(0, 500) : "Could not start this preview." });
    await recordPreviewUsage(supabase, { ownerId: userId, projectId: id, kind: "main", event: "failed" });
    console.error("Preview startup failed", error);
    const status = error instanceof PreviewStartupError ? error.status : 502;
    const message = error instanceof Error && error.message
      ? error.message.slice(0, 2_000)
      : "Could not start this preview. Verify the Vercel Sandbox configuration and repository scripts.";
    return NextResponse.json({ error: message }, { status });
  } finally {
    await releasePreviewSlot(supabase, reservation.reservationId);
  }
}
