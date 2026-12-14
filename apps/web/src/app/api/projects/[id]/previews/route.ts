import { randomBytes, randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { readBoundedJson } from "@/lib/read-bounded-json";
import { Sandbox } from "@vercel/sandbox";
import { getOwnedProject } from "@/lib/project-sandbox";
import { getGithubInstallationToken } from "@/lib/github-app";
import { encryptEnvironmentValue } from "@/lib/env-secrets";
import { detectRuntime } from "@/lib/runtime";
import { allowRequest } from "@/lib/request-guard";
import { reservePreviewSlot, releasePreviewSlot } from "@/lib/preview-reservations";
import { recordPreviewUsage, writeProjectNotification } from "@/lib/project-telemetry";
import { TERMINAL_PORT, TERMINAL_SERVER_SOURCE } from "@/lib/terminal-server-source";
import {
  PREVIEW_IDLE_TIMEOUT_MS,
  maxActivePreviewsPerUser,
  positiveSandboxLimit,
  PREVIEW_PORTS,
  previewNetworkPolicy,
  previewSandboxName,
  repositoryNetworkPolicy,
  SANDBOX_CWD,
  SANDBOX_TIMEOUT_MS,
  waitForSandboxPort,
} from "@/lib/sandbox";

export const runtime = "nodejs";
export const maxDuration = 60;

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

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const access = await getOwnedProject(id);
  if ("error" in access) return NextResponse.json({ error: access.error }, { status: access.status });
  const { data, error } = await access.supabase
    .from("project_previews")
    .select("id,preview_key,source_ref,source_type,preview_url,preview_port,status,expires_at,created_at")
    .eq("project_id", id)
    .order("created_at", { ascending: false });
  if (error) {
    return NextResponse.json({
      error: `Could not load branch previews: table project_previews is missing or blocked. Run supabase/migrations/20261213124353_project_console_foundation.sql in your Supabase SQL editor, then reload. (${error.message})`,
    }, { status: 500 });
  }
  return NextResponse.json({ previews: data ?? [] });
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const access = await getOwnedProject(id);
  if ("error" in access) return NextResponse.json({ error: access.error }, { status: access.status });
  if (!(await allowRequest(access.userId, "branch-preview", 4, 60_000))) {
    return NextResponse.json({ error: "Too many branch preview requests. Wait a minute and try again." }, { status: 429 });
  }

  const parsed = await readBoundedJson<{ ref?: unknown; type?: unknown }>(request, 8_192);
  if (!parsed.ok) return NextResponse.json({ error: parsed.reason === "too_large" ? "Request body is too large." : "Invalid JSON body." }, { status: parsed.reason === "too_large" ? 413 : 400 });
  const body = parsed.data;
  const type = body.type === "pull_request" ? "pull_request" : body.type === "branch" ? "branch" : null;
  const ref = typeof body.ref === "string" ? body.ref.trim() : "";
  if (!type || !ref || ref.length > 255) {
    return NextResponse.json({ error: "Choose a branch or pull request and provide its name or number." }, { status: 400 });
  }
  if (type === "branch" && (!/^[A-Za-z0-9][A-Za-z0-9._/-]{0,254}$/.test(ref) || ref.includes("..") || ref.endsWith("/") || ref.includes("//"))) {
    return NextResponse.json({ error: "Invalid branch name." }, { status: 400 });
  }
  if (type === "pull_request" && !/^\d{1,8}$/.test(ref)) {
    return NextResponse.json({ error: "Enter a pull request number." }, { status: 400 });
  }

  const previewKey = `${type === "branch" ? "branch" : "pr"}:${ref}`;
  const { data: existing } = await access.supabase
    .from("project_previews")
    .select("id,status,preview_url,sandbox_name")
    .eq("project_id", id)
    .eq("preview_key", previewKey)
    .maybeSingle();
  if (existing && existing.status !== "expired") {
    return NextResponse.json({
      error: existing.status === "stopped"
        ? "This preview is stopped. Use Restart to resume it, or delete it before recreating."
        : "A preview for this branch or pull request already exists.",
    }, { status: 409 });
  }
  if (existing?.status === "expired") {
    try {
      const oldSandbox = await Sandbox.get({ name: existing.sandbox_name });
      await oldSandbox.stop().catch(() => undefined);
      await oldSandbox.delete().catch(() => undefined);
    } catch {
      // The cleanup job may already have removed this Sandbox.
    }
    const { error: cleanupError } = await access.supabase
      .from("project_previews")
      .delete()
      .eq("id", existing.id)
      .eq("project_id", id);
    if (cleanupError) {
      return NextResponse.json({ error: "Could not remove the expired preview record. Delete it before recreating." }, { status: 500 });
    }
  }

  const activeSince = new Date().toISOString();
  await access.supabase.from("project_previews").update({
    status: "expired",
    preview_url: null,
    preview_port: null,
    terminal_token_encrypted: null,
    expires_at: null,
  }).eq("status", "running").lt("expires_at", activeSince);

  let installationToken: string | null = null;
  try {
    if (access.project.is_private) {
      const installation = await getGithubInstallationToken(access.userId);
      installationToken = installation?.token ?? null;
      if (!installationToken) return NextResponse.json({ error: "Reconnect the GitHub App to preview this private repository." }, { status: 403 });
    }
  } catch {
    return NextResponse.json({ error: "Could not obtain a GitHub installation token." }, { status: 502 });
  }

  const githubHeaders: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    ...(installationToken ? { Authorization: `Bearer ${installationToken}` } : {}),
  };
  if (type === "branch") {
    const check = await fetch(
      `https://api.github.com/repos/${access.project.repository_owner}/${access.project.repository_name}/branches/${encodeURIComponent(ref)}`,
      { headers: githubHeaders, cache: "no-store", signal: AbortSignal.timeout(10_000) },
    );
    if (check.status === 404) return NextResponse.json({ error: "Branch not found or GitHub App does not have access to it." }, { status: 404 });
    if (!check.ok) return NextResponse.json({ error: "Could not verify this GitHub branch." }, { status: 502 });
  } else {
    const check = await fetch(
      `https://api.github.com/repos/${access.project.repository_owner}/${access.project.repository_name}/pulls/${ref}`,
      { headers: githubHeaders, cache: "no-store", signal: AbortSignal.timeout(10_000) },
    );
    if (check.status === 404) return NextResponse.json({ error: "Pull request not found or GitHub App does not have access to it." }, { status: 404 });
    if (!check.ok) return NextResponse.json({ error: "Could not verify this pull request." }, { status: 502 });
    const pull = await check.json() as { state?: string };
    if (pull.state !== "open") return NextResponse.json({ error: "Only open pull requests can be previewed." }, { status: 409 });
  }

  // Branches and pull requests are untrusted code. Never expose project secrets to them.

  const previewId = randomUUID();
  const previewKeyName = previewSandboxName(id, previewKey);
  const config = {
    name: previewKeyName,
    image: "vercel/sandbox/universal",
    ports: PREVIEW_PORTS,
    networkPolicy: repositoryNetworkPolicy,
    persistent: true,
    timeout: SANDBOX_TIMEOUT_MS,
    resources: { vcpus: 1 as const },
    tags: { app: "repo-preview", projectId: id, previewId },
  };

  const reservation = await reservePreviewSlot(access.supabase, maxActivePreviewsPerUser());
  if (!reservation.reservationId) {
    return NextResponse.json({
      error: reservation.error === "limit"
        ? `Your account has reached the limit of ${maxActivePreviewsPerUser()} active previews. Stop or delete another preview first.`
        : "Could not reserve an active preview slot. Apply the atomic preview reservation migration first.",
    }, { status: reservation.error === "limit" ? 429 : 500 });
  }

  let sandbox: Sandbox | null = null;
  try {
    if (type === "branch" && !access.project.is_private) {
      sandbox = await Sandbox.create({
        ...config,
        source: {
          type: "git",
          url: `${access.project.repository_url}.git`,
          revision: ref,
          depth: 1,
        },
      });
    } else {
      sandbox = await Sandbox.create(config);
      const authEnvironment: Record<string, string> = { GIT_TERMINAL_PROMPT: "0" };
      if (installationToken) {
        const basic = Buffer.from(`x-access-token:${installationToken}`).toString("base64");
        authEnvironment.GIT_CONFIG_COUNT = "1";
        authEnvironment.GIT_CONFIG_KEY_0 = "http.https://github.com/.extraheader";
        authEnvironment.GIT_CONFIG_VALUE_0 = `AUTHORIZATION: basic ${basic}`;
      }
      const directory = `${SANDBOX_CWD}/${access.project.repository_name}`;
      const clone = await sandbox.runCommand({
        cmd: "git",
        args: [
          "clone",
          "--depth=1",
          "--branch",
          type === "branch" ? ref : access.project.default_branch,
          `${access.project.repository_url}.git`,
          directory,
        ],
        cwd: SANDBOX_CWD,
        env: authEnvironment,
        timeoutMs: 60_000,
      });
      if (clone.exitCode !== 0) throw new Error("Repository clone failed.");
      if (type === "pull_request") {
        const fetch = await sandbox.runCommand({
          cmd: "git",
          args: ["fetch", "origin", `pull/${ref}/head`],
          cwd: directory,
          env: authEnvironment,
          timeoutMs: 30_000,
        });
        if (fetch.exitCode !== 0) throw new Error("Pull request head fetch failed.");
        const checkout = await sandbox.runCommand({
          cmd: "git",
          args: ["checkout", "-b", `repo-preview-pr-${ref}`, "FETCH_HEAD"],
          cwd: directory,
          timeoutMs: 10_000,
        });
        if (checkout.exitCode !== 0) throw new Error("Pull request checkout failed.");
      }
    }

    const directory = `${SANDBOX_CWD}/${access.project.repository_name}`;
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
    if (listing.exitCode !== 0) throw new Error("Could not inspect repository files.");
    const fileNames = (await listing.stdout()).split("\n").map((name) => name.trim().replace(/^\.\//, "")).filter(Boolean);
    const runtime = detectRuntime({
      packageJson: manifest.exitCode === 0 ? await manifest.stdout() : "",
      requirementsText: requirements.exitCode === 0 ? await requirements.stdout() : "",
      pyprojectText: pyproject.exitCode === 0 ? await pyproject.stdout() : "",
      fileNames,
    });
    if (!runtime) throw new Error("No supported Node.js or Python project entry point was found.");

    const sourceSize = await sandbox.runCommand({ cmd: "du", args: SOURCE_SIZE_ARGS, cwd: directory, timeoutMs: 10_000 });
    const sourceSizeMb = Number((await sourceSize.stdout()).trim().split(/\s+/)[0]);
    const sourceLimitMb = positiveSandboxLimit("MAX_PROJECT_SOURCE_MB", 250, 1000);
    if (sourceSize.exitCode !== 0 || !Number.isFinite(sourceSizeMb) || sourceSizeMb > sourceLimitMb) {
      throw new Error(`Repository files exceed the ${sourceLimitMb} MB source limit. Dependencies are not counted; remove large assets from the repository.`);
    }

    let install;
    await sandbox.update({ networkPolicy: repositoryNetworkPolicy });
    try {
      install = await sandbox.runCommand({
        cmd: runtime.installCommand,
        args: runtime.installArgs,
        cwd: directory,
        timeoutMs: 45_000,
      });
    } finally {
      await sandbox.update({ networkPolicy: "deny-all" });
    }
    if (install.exitCode !== 0) throw new Error("Dependency installation failed.");

    const usage = await sandbox.runCommand({ cmd: "du", args: ["-sm", "--exclude=.git", "."], cwd: directory, timeoutMs: 10_000 });
    const usageMb = Number((await usage.stdout()).trim().split(/\s+/)[0]);
    const storageLimitMb = positiveSandboxLimit("MAX_SANDBOX_STORAGE_MB", 1024, 4096);
    if (usage.exitCode !== 0 || !Number.isFinite(usageMb) || usageMb > storageLimitMb) {
      throw new Error(`Installed project exceeds the ${storageLimitMb} MB storage limit.`);
    }

    // The application fetches external APIs at runtime, so it needs outbound access.
    await sandbox.update({ networkPolicy: previewNetworkPolicy() });
    const previewPort = runtime.port;
    const token = randomBytes(32).toString("base64url");
    const encryptedToken = encryptEnvironmentValue(token);
    const launchCommand = [runtime.runCommand, ...runtime.runArgs].map(shellQuote).join(" ");
    await sandbox.runCommand({
      cmd: "bash",
      args: ["-lc", `mkdir -p /tmp && nohup ${launchCommand} > /tmp/repo-preview-preview.log 2>&1 < /dev/null & echo $! > /tmp/repo-preview-preview.pid`],
      cwd: directory,
      env: { HOST: "0.0.0.0", HOSTNAME: "0.0.0.0", PORT: String(previewPort), ...(runtime.kind === "python" ? { PYTHONPATH: directory } : {}) },
      detached: true,
      timeoutMs: 10_000,
    });
    await sandbox.writeFiles([{ path: "/tmp/repo-preview-terminal-server.cjs", content: Buffer.from(TERMINAL_SERVER_SOURCE, "utf8") }]);
    await sandbox.runCommand({
      cmd: "node",
      args: ["/tmp/repo-preview-terminal-server.cjs", token, String(TERMINAL_PORT), directory],
      env: { REPO_PREVIEW_ORIGIN: new URL(request.url).origin },
      detached: true,
      timeoutMs: 5_000,
    });

    const previewReady = await waitForSandboxPort(sandbox, previewPort);
    const terminalReady = previewReady && await waitForSandboxPort(sandbox, TERMINAL_PORT, 6);
    if (!previewReady || !terminalReady) throw new Error("The preview or interactive terminal did not become ready.");
    const previewUrl = sandbox.domain(previewPort);
    const expiresAt = new Date(Date.now() + PREVIEW_IDLE_TIMEOUT_MS).toISOString();
    const { error: insertError } = await access.supabase.from("project_previews").insert({
      id: previewId,
      project_id: id,
      owner_id: access.userId,
      preview_key: previewKey,
      source_ref: type === "pull_request" ? `refs/pull/${ref}/head` : ref,
      source_type: type,
      sandbox_name: previewKeyName,
      preview_url: previewUrl,
      preview_port: previewPort,
      status: "running",
      expires_at: expiresAt,
      terminal_token_encrypted: encryptedToken,
    });
    if (insertError) throw new Error("Could not register the branch preview.");
    await writeProjectNotification(access.supabase, {
      ownerId: access.userId,
      projectId: id,
      previewId,
      type: "preview_started",
      title: "Branch preview started",
      message: `${type === "pull_request" ? "Pull request" : "Branch"} ${ref} is now running on port ${previewPort}.`,
    });
    await recordPreviewUsage(access.supabase, { ownerId: access.userId, projectId: id, previewId, kind: "branch", event: "started" });

    return NextResponse.json({
      preview: {
        id: previewId, preview_key: previewKey, source_ref: ref, source_type: type,
        preview_url: previewUrl, preview_port: previewPort, status: "running", expires_at: expiresAt,
      },
      framework: runtime.framework,
      packageManager: runtime.packageManager,
    }, { status: 201 });
  } catch (error) {
    await sandbox?.update({ networkPolicy: "deny-all" }).catch(() => undefined);
    await sandbox?.delete().catch(() => undefined);
    const message = error instanceof Error ? error.message : "Branch preview failed.";
    await writeProjectNotification(access.supabase, { ownerId: access.userId, projectId: id, previewId, type: "preview_failed", title: "Branch preview failed", message });
    await recordPreviewUsage(access.supabase, { ownerId: access.userId, projectId: id, previewId, kind: "branch", event: "failed" });
    return NextResponse.json({ error: message.slice(0, 1_000) }, { status: 502 });
  } finally {
    await releasePreviewSlot(access.supabase, reservation.reservationId);
  }
}
