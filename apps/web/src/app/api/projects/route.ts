import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { readBoundedJson } from "@/lib/read-bounded-json";
import { Sandbox } from "@vercel/sandbox";
import { createClient } from "@/lib/supabase/server";
import { getGithubInstallationToken } from "@/lib/github-app";
import { allowRequest } from "@/lib/request-guard";
import { PREVIEW_PORTS, repositoryNetworkPolicy, sandboxName, SANDBOX_TIMEOUT_MS, SANDBOX_CWD } from "@/lib/sandbox";
import { parseGitHubRepositoryUrl } from "@/lib/validation";
import { releaseProjectImportSlot, reserveProjectImportSlot } from "@/lib/preview-reservations";

export const runtime = "nodejs";
export const maxDuration = 60;

async function getUser() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (error || typeof userId !== "string") return null;
  return { supabase, userId };
}

export async function GET() {
  const auth = await getUser();
  if (!auth) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

  const { data, error } = await auth.supabase
    .from("projects")
    .select("id,name,repository_url,repository_owner,repository_name,default_branch,is_private,thumbnail_url,created_at,sandbox_sessions(id,status,startup_stage,preview_url,preview_port,expires_at)")
    .order("created_at", { ascending: false });

  if (error) return NextResponse.json({ error: "Could not load projects." }, { status: 500 });
  return NextResponse.json({ projects: data ?? [] });
}

export async function POST(request: Request) {
  const auth = await getUser();
  if (!auth) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (!(await allowRequest(auth.userId, "import", 5, 60_000))) {
    return NextResponse.json({ error: "Too many import attempts. Wait a minute and try again." }, { status: 429 });
  }

  const parsed = await readBoundedJson<{ repositoryUrl?: unknown }>(request, 8192);
  if (!parsed.ok) return NextResponse.json({ error: parsed.reason === "too_large" ? "Request body is too large." : "Invalid JSON body." }, { status: parsed.reason === "too_large" ? 413 : 400 });
  const body = parsed.data;

  const repository = parseGitHubRepositoryUrl(body.repositoryUrl);
  if (!repository) return NextResponse.json({ error: "Enter a valid https://github.com/owner/repository URL." }, { status: 400 });

  let installationToken: string | null = null;
  try {
    const installation = await getGithubInstallationToken(auth.userId);
    installationToken = installation?.token ?? null;
  } catch {
    return NextResponse.json({ error: "Could not obtain a GitHub App installation token. Reconnect GitHub and try again." }, { status: 502 });
  }

  const metadataResponse = await fetch(`https://api.github.com/repos/${repository.owner}/${repository.repository}`, {
    headers: {
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      ...(installationToken ? { Authorization: `Bearer ${installationToken}` } : {}),
    },
    signal: AbortSignal.timeout(10_000),
    cache: "no-store",
  });

  if (metadataResponse.status === 404) {
    return NextResponse.json({
      error: "Repository not found, or it is private and your GitHub App is not installed with access to it.",
    }, { status: 404 });
  }
  if (!metadataResponse.ok) return NextResponse.json({ error: "GitHub could not verify this repository. Try again later." }, { status: 502 });

  const metadata = await metadataResponse.json() as {
    private?: boolean;
    name?: string;
    default_branch?: string;
  };
  const isPrivate = Boolean(metadata.private);
  if (isPrivate && !installationToken) {
    return NextResponse.json({ error: "Connect the Repo Preview GitHub App and grant it access to this private repository first." }, { status: 403 });
  }

  const defaultBranch = metadata.default_branch || "main";
  const projectId = randomUUID();
  const reservation = await reserveProjectImportSlot(auth.supabase, projectId, 3);
  if (!reservation.reservationId) {
    return NextResponse.json({
      error: reservation.error === "limit"
        ? "The current early-access limit is 3 projects per account. Delete an existing project to import another."
        : "Could not reserve a project slot. Apply the atomic project import reservation migration first.",
    }, { status: reservation.error === "limit" ? 429 : 500 });
  }

  const { data: project, error: insertError } = await auth.supabase
    .from("projects")
    .insert({
      id: projectId,
      owner_id: auth.userId,
      name: metadata.name || repository.repository,
      repository_url: repository.repositoryUrl,
      repository_owner: repository.owner,
      repository_name: repository.repository,
      default_branch: defaultBranch,
      is_private: isPrivate,
    })
    .select("id,name,repository_url,repository_owner,repository_name,default_branch,is_private,created_at")
    .single();

  if (insertError || !project) {
    await releaseProjectImportSlot(auth.supabase, reservation.reservationId);
    return NextResponse.json({ error: "Could not save this project. Apply the project console migration and try again." }, { status: 500 });
  }

  let sandbox: Sandbox | null = null;
  try {
    const config = {
      name: sandboxName(project.id),
      image: "vercel/sandbox/universal",
      ports: PREVIEW_PORTS,
      networkPolicy: repositoryNetworkPolicy,
      persistent: true,
      timeout: SANDBOX_TIMEOUT_MS,
      resources: { vcpus: 1 },
      tags: { app: "repo-preview", projectId: project.id, ownerId: auth.userId },
    };

    if (isPrivate) {
      sandbox = await Sandbox.create(config);
      const basic = Buffer.from(`x-access-token:${installationToken}`).toString("base64");
      const clone = await sandbox.runCommand({
        cmd: "git",
        args: ["clone", "--depth=1", "--branch", defaultBranch, repository.cloneUrl, `${SANDBOX_CWD}/${repository.repository}`],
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
        const output = (await clone.stderr()).slice(-1_500);
        await sandbox.delete().catch(() => undefined);
        await auth.supabase.from("projects").delete().eq("id", project.id);
        return NextResponse.json({ error: `Could not clone the private repository: ${output || "Git returned a non-zero exit code."}` }, { status: 502 });
      }
    } else {
      sandbox = await Sandbox.create({
        ...config,
        source: { type: "git", url: repository.cloneUrl, revision: defaultBranch, depth: 1 },
      });
    }

    const { error: sessionError } = await auth.supabase.from("sandbox_sessions").insert({
      project_id: project.id,
      sandbox_name: sandboxName(project.id),
      status: "stopped",
      preview_url: null,
      preview_port: null,
    });

    if (sessionError) {
      await sandbox.delete().catch(() => undefined);
      await auth.supabase.from("projects").delete().eq("id", project.id);
      return NextResponse.json({ error: "The sandbox was created but could not be registered. Please retry." }, { status: 500 });
    }

    return NextResponse.json({ project, status: "imported" }, { status: 201 });
  } catch (error) {
    await sandbox?.delete().catch(() => undefined);
    await auth.supabase.from("projects").delete().eq("id", project.id);
    console.error("Repository sandbox creation failed", error);
    return NextResponse.json({ error: "Could not create the isolated repository sandbox. Check the Vercel Sandbox configuration and try again." }, { status: 502 });
  } finally {
    await releaseProjectImportSlot(auth.supabase, reservation.reservationId);
  }
}
