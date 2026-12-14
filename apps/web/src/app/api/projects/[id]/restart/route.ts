import { NextResponse } from "next/server";
import { readBoundedJson } from "@/lib/read-bounded-json";
import { decryptEnvironmentRows } from "@/lib/env-secrets";
import { detectRuntime } from "@/lib/runtime";
import { allowRequest } from "@/lib/request-guard";
import { getOwnedSandbox } from "@/lib/project-sandbox";
import { positiveSandboxLimit, PREVIEW_IDLE_TIMEOUT_MS, previewNetworkPolicy, repositoryNetworkPolicy } from "@/lib/sandbox";

export const runtime = "nodejs";
export const maxDuration = 240;

function shellQuote(value: string) {
  return `'${value.replaceAll("'", "'\\''")}'`;
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const access = await getOwnedSandbox(id);
  if ("error" in access) return NextResponse.json({ error: access.error }, { status: access.status });
  if (access.session.status !== "running" || !access.session.preview_port) {
    return NextResponse.json({ error: "Start the preview before restarting it." }, { status: 409 });
  }
  if (!(await allowRequest(access.userId, "preview-restart", 5, 60_000))) {
    return NextResponse.json({ error: "Too many restart requests. Wait a minute and try again." }, { status: 429 });
  }

  const parsed = request.body
    ? await readBoundedJson<{ reinstallDependencies?: unknown }>(request, 8_192)
    : { ok: true as const, data: {} as { reinstallDependencies?: unknown } };
  if (!parsed.ok) return NextResponse.json({ error: parsed.reason === "too_large" ? "Request body is too large." : "Invalid JSON body." }, { status: parsed.reason === "too_large" ? 413 : 400 });
  const body = parsed.data;
  if (body.reinstallDependencies !== undefined && typeof body.reinstallDependencies !== "boolean") {
    return NextResponse.json({ error: "reinstallDependencies must be a boolean." }, { status: 400 });
  }

  const { data: environmentRows, error: envError } = await access.supabase
    .from("project_environment_variables")
    .select("name,encrypted_value")
    .eq("project_id", id);
  if (envError) return NextResponse.json({ error: "Could not load project environment variables." }, { status: 500 });

  let projectEnv: Record<string, string>;
  try { projectEnv = decryptEnvironmentRows(environmentRows ?? []); }
  catch { return NextResponse.json({ error: "Could not decrypt environment variables. Verify ENV_ENCRYPTION_KEY." }, { status: 503 }); }

  try {
    await access.sandbox.update({ networkPolicy: "deny-all" });
    const [manifest, requirements, pyproject] = await Promise.all([
      access.sandbox.runCommand({ cmd: "cat", args: ["package.json"], cwd: access.cwd, timeoutMs: 5_000 }),
      access.sandbox.runCommand({ cmd: "cat", args: ["requirements.txt"], cwd: access.cwd, timeoutMs: 5_000 }),
      access.sandbox.runCommand({ cmd: "cat", args: ["pyproject.toml"], cwd: access.cwd, timeoutMs: 5_000 }),
    ]);
    const listing = await access.sandbox.runCommand({
      cmd: "find",
      args: [".", "-maxdepth", "3", "-type", "f", "-not", "-path", "./node_modules/*", "-not", "-path", "./.git/*", "-printf", "%p\\n"],
      cwd: access.cwd,
      timeoutMs: 5_000,
    });
    if (listing.exitCode !== 0) return NextResponse.json({ error: "Could not inspect project files." }, { status: 502 });
    const files = (await listing.stdout()).split("\n").map((name) => name.trim().replace(/^\.\//, "")).filter(Boolean);
    const runtimeConfig = detectRuntime({
      packageJson: manifest.exitCode === 0 ? await manifest.stdout() : "",
      requirementsText: requirements.exitCode === 0 ? await requirements.stdout() : "",
      pyprojectText: pyproject.exitCode === 0 ? await pyproject.stdout() : "",
      fileNames: files,
    });
    if (!runtimeConfig) return NextResponse.json({ error: "No supported Node.js or Python project entry point was found." }, { status: 422 });

    if (body.reinstallDependencies !== false) {
      await access.sandbox.update({ networkPolicy: repositoryNetworkPolicy });
      try {
        const install = await access.sandbox.runCommand({
          cmd: runtimeConfig.installCommand,
          args: runtimeConfig.installArgs,
          cwd: access.cwd,
          timeoutMs: 120_000,
        });
        if (install.exitCode !== 0) {
          return NextResponse.json({ error: (await install.stderr()).slice(0, 1_500) || "Dependency installation failed." }, { status: 422 });
        }

        const usage = await access.sandbox.runCommand({
          cmd: "du", args: ["-sm", "--exclude=.git", "."], cwd: access.cwd, timeoutMs: 10_000,
        });
        const usageMb = Number((await usage.stdout()).trim().split(/\s+/)[0]);
        const storageLimitMb = positiveSandboxLimit("MAX_SANDBOX_STORAGE_MB", 1024, 4096);
        if (usage.exitCode !== 0 || !Number.isFinite(usageMb) || usageMb > storageLimitMb) {
          return NextResponse.json({ error: `Installed project exceeds the ${storageLimitMb} MB storage limit.` }, { status: 413 });
        }
      } finally {
        await access.sandbox.update({ networkPolicy: "deny-all" });
      }
    }

    await access.sandbox.update({ networkPolicy: previewNetworkPolicy() });
    const command = [runtimeConfig.runCommand, ...runtimeConfig.runArgs].map(shellQuote).join(" ");
    const launch = await access.sandbox.runCommand({
      cmd: "bash",
      args: ["-lc", `if [ -f /tmp/repo-preview-preview.pid ]; then kill "$(cat /tmp/repo-preview-preview.pid)" 2>/dev/null || true; fi; sleep 1; nohup ${command} > /tmp/repo-preview-preview.log 2>&1 < /dev/null & echo $! > /tmp/repo-preview-preview.pid`],
      cwd: access.cwd,
      env: { ...projectEnv, HOST: "0.0.0.0", HOSTNAME: "0.0.0.0", PORT: String(runtimeConfig.port), ...(runtimeConfig.kind === "python" ? { PYTHONPATH: access.cwd } : {}) },
      detached: true,
      timeoutMs: 10_000,
    });
    if (launch.exitCode !== 0) return NextResponse.json({ error: "Could not relaunch the preview process." }, { status: 502 });

    const previewUrl = access.sandbox.domain(runtimeConfig.port);
    const expiresAt = new Date(Date.now() + PREVIEW_IDLE_TIMEOUT_MS).toISOString();
    const { error } = await access.supabase.from("sandbox_sessions").update({
      preview_url: previewUrl,
      preview_port: runtimeConfig.port,
      expires_at: expiresAt,
    }).eq("id", access.session.id);
    if (error) return NextResponse.json({ error: "Preview restarted but session status could not be updated." }, { status: 500 });
    return NextResponse.json({ restarted: true, previewUrl, port: runtimeConfig.port, expiresAt });
  } catch (error) {
    await access.sandbox.update({ networkPolicy: "deny-all" }).catch(() => undefined);
    console.error("Preview restart failed", error);
    return NextResponse.json({ error: "Could not restart the preview." }, { status: 502 });
  }
}
