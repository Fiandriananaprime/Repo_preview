import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getProjectSandbox, PREVIEW_PORT, SANDBOX_CWD } from "@/lib/sandbox";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getClaims();
  const userId = auth?.claims?.sub;
  if (authError || typeof userId !== "string") return NextResponse.json({ error: "Authentication required." }, { status: 401 });

  const { data: project, error: projectError } = await supabase.from("projects").select("id,repository_name").eq("id", id).single();
  if (projectError || !project) return NextResponse.json({ error: "Project not found." }, { status: 404 });
  const { data: session, error: sessionError } = await supabase.from("sandbox_sessions").select("id,sandbox_name,status").eq("project_id", id).single();
  if (sessionError || !session) return NextResponse.json({ error: "Sandbox not found for this project." }, { status: 404 });

  try {
    const sandbox = await getProjectSandbox(id);
    const projectDirectory = `${SANDBOX_CWD}/${project.repository_name}`;
    const manifest = await sandbox.runCommand({ cmd: "cat", args: ["package.json"], cwd: projectDirectory, timeoutMs: 10_000 });
    if (manifest.exitCode !== 0) return NextResponse.json({ error: "This repository does not contain a readable package.json. Only Node.js projects are supported currently." }, { status: 422 });
    let packageJson: { scripts?: Record<string, string>; dependencies?: Record<string, string>; devDependencies?: Record<string, string> };
    try { packageJson = JSON.parse(await manifest.stdout()); } catch { return NextResponse.json({ error: "The repository package.json is invalid." }, { status: 422 }); }

    const scripts = packageJson.scripts || {};
    const scriptName = typeof scripts.dev === "string" ? "dev" : typeof scripts.start === "string" ? "start" : null;
    if (!scriptName) return NextResponse.json({ error: "No dev or start script was found in package.json." }, { status: 422 });

    const install = await sandbox.runCommand({
      cmd: "npm",
      args: ["install", "--ignore-scripts", "--no-audit", "--no-fund"],
      cwd: projectDirectory,
      timeoutMs: 45_000,
    });
    if (install.exitCode !== 0) {
      const output = (await install.stderr()).slice(-2500);
      return NextResponse.json({ error: `Dependency installation failed: ${output || "npm returned a non-zero exit code."}` }, { status: 422 });
    }

    await sandbox.update({ networkPolicy: "deny-all" });
    const isNext = Boolean(packageJson.dependencies?.next || packageJson.devDependencies?.next);
    const isVite = Boolean(packageJson.dependencies?.vite || packageJson.devDependencies?.vite);
    const isAstro = Boolean(packageJson.dependencies?.astro || packageJson.devDependencies?.astro);
    const args = ["run", scriptName];
    if (isNext) args.push("--", "--hostname", "0.0.0.0", "--port", String(PREVIEW_PORT));
    else if (isVite || isAstro) args.push("--", "--host", "0.0.0.0", "--port", String(PREVIEW_PORT));
    const command = await sandbox.runCommand({
      cmd: "npm",
      args,
      cwd: SANDBOX_CWD,
      env: { HOST: "0.0.0.0", HOSTNAME: "0.0.0.0", PORT: String(PREVIEW_PORT) },
      detached: true,
      timeoutMs: 20 * 60 * 1000,
    });
    const previewUrl = sandbox.domain(PREVIEW_PORT);
    const { error: updateError } = await supabase.from("sandbox_sessions").update({
      status: "running",
      preview_url: previewUrl,
      started_at: new Date().toISOString(),
      stopped_at: null,
      expires_at: new Date(Date.now() + 20 * 60 * 1000).toISOString(),
    }).eq("id", session.id);
    if (updateError) return NextResponse.json({ error: "Preview started but its status could not be saved. Refresh the workspace." }, { status: 500 });
    return NextResponse.json({ previewUrl, status: "running" });
  } catch (error) {
    console.error("Preview startup failed", error);
    return NextResponse.json({ error: "Could not start this preview. Verify the Vercel Sandbox configuration and repository scripts." }, { status: 502 });
  }
}
