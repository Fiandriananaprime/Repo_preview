import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { Sandbox } from "@vercel/sandbox";
import { repositoryNetworkPolicy, sandboxName, SANDBOX_TIMEOUT_MS } from "@/lib/sandbox";

export const runtime = "nodejs";
export const maxDuration = 60;

async function getUser() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (error || typeof userId !== "string") return null;
  return { supabase, userId };
}

function parseGitHubUrl(value: unknown) {
  if (typeof value !== "string" || value.length > 300) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.hostname.toLowerCase() !== "github.com" || url.username || url.password || url.search || url.hash) return null;
    const parts = url.pathname.split("/").filter(Boolean);
    if (parts.length !== 2) return null;
    const owner = parts[0];
    const repository = parts[1].replace(/\.git$/i, "");
    if (!/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/.test(owner) || !/^[A-Za-z0-9_.-]{1,100}$/.test(repository)) return null;
    return { owner, repository, url: `https://github.com/${owner}/${repository}.git` };
  } catch {
    return null;
  }
}

export async function GET() {
  const auth = await getUser();
  if (!auth) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const { data, error } = await auth.supabase
    .from("projects")
    .select("id,name,repository_url,repository_owner,repository_name,default_branch,created_at,sandbox_sessions(id,status,preview_url)")
    .order("created_at", { ascending: false });
  if (error) return NextResponse.json({ error: "Could not load projects." }, { status: 500 });
  return NextResponse.json({ projects: data ?? [] });
}

export async function POST(request: Request) {
  const auth = await getUser();
  if (!auth) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

  let body: { repositoryUrl?: unknown };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 }); }
  const { count: projectCount, error: countError } = await auth.supabase.from("projects").select("id", { count: "exact", head: true });
  if (countError) return NextResponse.json({ error: "Could not verify your project quota." }, { status: 500 });
  if ((projectCount ?? 0) >= 3) return NextResponse.json({ error: "The current early-access limit is 3 projects per account. Delete an existing project to import another." }, { status: 429 });

  const repository = parseGitHubUrl(body.repositoryUrl);
  if (!repository) return NextResponse.json({ error: "Enter a valid https://github.com/owner/repository URL." }, { status: 400 });

  const metadataResponse = await fetch(`https://api.github.com/repos/${repository.owner}/${repository.repository}`, {
    headers: { Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" },
    signal: AbortSignal.timeout(10_000),
    cache: "no-store",
  });
  if (metadataResponse.status === 404) return NextResponse.json({ error: "Repository not found or not public. Private repositories are not supported yet." }, { status: 404 });
  if (!metadataResponse.ok) return NextResponse.json({ error: "GitHub could not verify this repository. Try again later." }, { status: 502 });
  const metadata = await metadataResponse.json() as { private?: boolean; name?: string; full_name?: string; default_branch?: string };
  if (metadata.private) return NextResponse.json({ error: "Private repositories require GitHub App authorization, which is not configured yet." }, { status: 403 });

  const { data: project, error: insertError } = await auth.supabase
    .from("projects")
    .insert({
      owner_id: auth.userId,
      name: metadata.name || repository.repository,
      repository_url: `https://github.com/${repository.owner}/${repository.repository}`,
      repository_owner: repository.owner,
      repository_name: repository.repository,
      default_branch: metadata.default_branch || "main",
    })
    .select("id,name,repository_url,repository_owner,repository_name,default_branch,created_at")
    .single();

  if (insertError || !project) return NextResponse.json({ error: "Could not save this project." }, { status: 500 });

  try {
    const sandbox = await Sandbox.create({
      name: sandboxName(project.id),
      image: "vercel/sandbox/node:22",
      source: { type: "git", url: repository.url, revision: metadata.default_branch || "main", depth: 1 },
      ports: [3000, 4173, 4321, 5173, 8000, 8080],
      networkPolicy: repositoryNetworkPolicy,
      persistent: true,
      timeout: SANDBOX_TIMEOUT_MS,
      resources: { vcpus: 2 },
      tags: { app: "repo-preview", projectId: project.id, ownerId: auth.userId },
    });

    const { error: sessionError } = await auth.supabase.from("sandbox_sessions").insert({
      project_id: project.id,
      sandbox_name: sandboxName(project.id),
      status: "stopped",
      preview_url: null,
    });
    if (sessionError) {
      await sandbox.stop().catch(() => undefined);
      await auth.supabase.from("projects").delete().eq("id", project.id);
      return NextResponse.json({ error: "The sandbox was created but could not be registered. Please retry." }, { status: 500 });
    }
    return NextResponse.json({ project, status: "imported" }, { status: 201 });
  } catch (error) {
    await auth.supabase.from("projects").delete().eq("id", project.id);
    console.error("Repository sandbox creation failed", error);
    return NextResponse.json({ error: "Could not create the isolated repository sandbox. Check Vercel Sandbox availability and try again." }, { status: 502 });
  }
}
