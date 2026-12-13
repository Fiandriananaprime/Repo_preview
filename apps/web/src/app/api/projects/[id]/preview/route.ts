import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getProjectSandbox, SANDBOX_CWD } from "@/lib/sandbox";
import {
  detectFramework,
  detectPackageManager,
  installCommand,
  previewCommand,
  resolvePreviewPort,
} from "@/lib/runtime-detection";

export const runtime = "nodejs";
export const maxDuration = 60;

type PackageManifest = {
  packageManager?: string;
  scripts?: Record<string, string>;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
};

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getClaims();
  const userId = auth?.claims?.sub;
  if (authError || typeof userId !== "string") {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const { data: project, error: projectError } = await supabase
    .from("projects")
    .select("id,repository_name")
    .eq("id", id)
    .single();
  if (projectError || !project) return NextResponse.json({ error: "Project not found." }, { status: 404 });

  const { data: session, error: sessionError } = await supabase
    .from("sandbox_sessions")
    .select("id,sandbox_name,status")
    .eq("project_id", id)
    .single();
  if (sessionError || !session) return NextResponse.json({ error: "Sandbox not found for this project." }, { status: 404 });

  try {
    const sandbox = await getProjectSandbox(id);
    const projectDirectory = `${SANDBOX_CWD}/${project.repository_name}`;
    const manifestResult = await sandbox.runCommand({
      cmd: "cat",
      args: ["package.json"],
      cwd: projectDirectory,
      timeoutMs: 10_000,
    });
    if (manifestResult.exitCode !== 0) {
      return NextResponse.json({ error: "This repository has no readable package.json. A Node.js package manifest is required." }, { status: 422 });
    }

    let manifest: PackageManifest;
    try {
      manifest = JSON.parse(await manifestResult.stdout()) as PackageManifest;
    } catch {
      return NextResponse.json({ error: "The repository package.json is invalid." }, { status: 422 });
    }

    const scripts = manifest.scripts ?? {};
    const scriptName = typeof scripts.dev === "string" ? "dev" : typeof scripts.start === "string" ? "start" : null;
    if (!scriptName) return NextResponse.json({ error: "No dev or start script was found in package.json." }, { status: 422 });

    const lockResult = await sandbox.runCommand({
      cmd: "find",
      args: [".", "-maxdepth", "1", "-type", "f", "-printf", "%f\\n"],
      cwd: projectDirectory,
      timeoutMs: 5_000,
    });
    const lockfiles = lockResult.exitCode === 0 ? (await lockResult.stdout()).split("\\n") : [];
    const packageManager = detectPackageManager(manifest, lockfiles);
    const framework = detectFramework(manifest);
    const port = resolvePreviewPort(framework, scripts[scriptName]);

    const install = installCommand(packageManager);
    const installResult = await sandbox.runCommand({
      ...install,
      cwd: projectDirectory,
      timeoutMs: 45_000,
    });
    if (installResult.exitCode !== 0) {
      const [stdout, stderr] = await Promise.all([installResult.stdout(), installResult.stderr()]);
      return NextResponse.json(
        { error: "Dependency installation failed.", packageManager, details: `${stdout}\\n${stderr}`.slice(-5_000) },
        { status: 422 },
      );
    }

    // Repository code is untrusted: deny egress before running its dev server.
    await sandbox.update({ networkPolicy: "deny-all" });
    const command = previewCommand(packageManager, scriptName, framework, port);
    await sandbox.runCommand({
      cmd: command.cmd,
      args: command.args,
      cwd: projectDirectory,
      env: command.env,
      detached: true,
      timeoutMs: 20 * 60 * 1000,
    });

    const previewUrl = sandbox.domain(port);
    const { error: updateError } = await supabase
      .from("sandbox_sessions")
      .update({
        status: "running",
        preview_url: previewUrl,
        started_at: new Date().toISOString(),
        stopped_at: null,
        expires_at: new Date(Date.now() + 20 * 60 * 1000).toISOString(),
      })
      .eq("id", session.id);
    if (updateError) {
      return NextResponse.json(
        { error: "Preview started but its status could not be saved. Refresh the workspace." },
        { status: 500 },
      );
    }

    return NextResponse.json({ previewUrl, status: "running", packageManager, framework, port });
  } catch (error) {
    console.error("Preview startup failed", error);
    return NextResponse.json(
      { error: "Could not start this preview. Verify Vercel Sandbox availability and the repository's start script." },
      { status: 502 },
    );
  }
}
