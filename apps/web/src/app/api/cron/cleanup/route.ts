import { timingSafeEqual } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { Sandbox } from "@vercel/sandbox";

export const runtime = "nodejs";
export const maxDuration = 60;

function authorized(request: Request) {
  const secret = process.env.CRON_SECRET;
  const provided = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  if (!secret || secret.length < 32 || provided.length !== secret.length) return false;
  return timingSafeEqual(Buffer.from(provided), Buffer.from(secret));
}


async function deleteSandboxIfPresent(name: string) {
  try {
    const sandbox = await Sandbox.get({ name });
    await sandbox.stop().catch(() => undefined);
    await sandbox.delete();
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (/not found|404|does not exist/i.test(message)) return;
    throw error;
  }
}

export async function GET(request: Request) {
  if (!authorized(request)) return Response.json({ error: "Unauthorized." }, { status: 401 });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return Response.json({ error: "Supabase service-role configuration is missing." }, { status: 503 });

  const supabase = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const now = new Date();
  const nowIso = now.toISOString();
  const staleBefore = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();

  const { data: expired, error } = await supabase
    .from("sandbox_sessions")
    .select("id,sandbox_name,project_id,status,started_at")
    .eq("status", "running")
    .not("expires_at", "is", null)
    .lt("expires_at", nowIso)
    .limit(100);

  if (error) return Response.json({ error: "Could not find expired Sandbox sessions." }, { status: 500 });

  const cleaned: string[] = [];
  const failures: string[] = [];
  for (const session of expired ?? []) {
    try {
      await deleteSandboxIfPresent(session.sandbox_name);
      const { error: updateError } = await supabase.from("sandbox_sessions").update({
        status: "expired",
        preview_url: null,
        preview_port: null,
        terminal_token_encrypted: null,
        stopped_at: nowIso,
        expires_at: null,
      }).eq("id", session.id);
      if (updateError) throw updateError;
      const { data: project } = await supabase.from("projects").select("owner_id,name").eq("id", session.project_id).maybeSingle();
      if (project) {
        await supabase.from("project_notifications").insert({ owner_id: project.owner_id, project_id: session.project_id, notification_type: "preview_expired", title: "Preview expired", message: `${project.name} was stopped because its Sandbox reached its expiry time.` });
        await supabase.from("preview_usage_events").insert({ owner_id: project.owner_id, project_id: session.project_id, preview_kind: "main", event_type: "expired", vcpus: 1, duration_seconds: Math.max(0, Math.floor((now.getTime() - new Date(session.started_at ?? nowIso).getTime()) / 1000)) });
      }
      cleaned.push(session.id);
    } catch {
      failures.push(session.id);
    }
  }

  const { data: abandoned, error: abandonedError } = await supabase
    .from("sandbox_sessions")
    .select("id,sandbox_name,project_id,status")
    .eq("status", "stopped")
    .lt("updated_at", staleBefore)
    .limit(100);

  if (!abandonedError) {
    for (const session of abandoned ?? []) {
      try {
        const sandbox = await Sandbox.get({ name: session.sandbox_name });
        await sandbox.stop().catch(() => undefined);
        await sandbox.delete().catch(() => undefined);
        const { error: updateError } = await supabase.from("sandbox_sessions").update({
          status: "expired",
          terminal_token_encrypted: null,
          preview_port: null,
          preview_url: null,
          expires_at: null,
        }).eq("id", session.id);
        if (updateError) throw updateError;
        cleaned.push(session.id);
      } catch {
        failures.push(session.id);
      }
    }
  }

  // A failed preview start leaves a stopped Sandbox behind. Its snapshot still
  // counts against Snapshots Storage, so remove it after a day.
  const failedBefore = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString();
  const { data: failedSessions, error: failedError } = await supabase
    .from("sandbox_sessions")
    .select("id,sandbox_name")
    .eq("status", "failed")
    .lt("updated_at", failedBefore)
    .limit(100);

  if (!failedError) {
    for (const session of failedSessions ?? []) {
      try {
        await deleteSandboxIfPresent(session.sandbox_name);
        cleaned.push(session.id);
      } catch {
        failures.push(session.id);
      }
    }
  }

  const { data: expiredBranches, error: branchError } = await supabase
    .from("project_previews")
    .select("id,sandbox_name,project_id,owner_id,source_ref,source_type,started_at")
    .eq("status", "running")
    .not("expires_at", "is", null)
    .lt("expires_at", nowIso)
    .limit(100);

  if (!branchError) {
    for (const preview of expiredBranches ?? []) {
      try {
        await deleteSandboxIfPresent(preview.sandbox_name);
        const { error: updateError } = await supabase.from("project_previews").update({
          status: "expired",
          preview_url: null,
          preview_port: null,
          terminal_token_encrypted: null,
          expires_at: null,
        }).eq("id", preview.id);
        if (updateError) throw updateError;
        const label = `${preview.source_type === "pull_request" ? "Pull request" : "Branch"} ${preview.source_ref}`;
        await supabase.from("project_notifications").insert({ owner_id: preview.owner_id, project_id: preview.project_id, preview_id: preview.id, notification_type: "preview_expired", title: "Branch preview expired", message: `${label} preview reached its Sandbox expiry time.` });
        await supabase.from("preview_usage_events").insert({ owner_id: preview.owner_id, project_id: preview.project_id, preview_id: preview.id, preview_kind: "branch", event_type: "expired", vcpus: 1, duration_seconds: Math.max(0, Math.floor((now.getTime() - new Date(preview.started_at ?? nowIso).getTime()) / 1000)) });
        cleaned.push(preview.id);
      } catch {
        failures.push(preview.id);
      }
    }
  }

  const { data: abandonedBranches, error: oldBranchesError } = await supabase
    .from("project_previews")
    .select("id,sandbox_name")
    .eq("status", "stopped")
    .lt("updated_at", staleBefore)
    .limit(100);

  if (!oldBranchesError) {
    for (const preview of abandonedBranches ?? []) {
      try {
        await deleteSandboxIfPresent(preview.sandbox_name);
        const { error: deleteError } = await supabase.from("project_previews").delete().eq("id", preview.id);
        if (deleteError) throw deleteError;
        cleaned.push(preview.id);
      } catch {
        failures.push(preview.id);
      }
    }
  }

  await supabase.from("api_rate_limits").delete().lt("window_started_at", staleBefore);

  return Response.json({ cleaned: cleaned.length, failed: failures.length, cleanedSessionIds: cleaned, failedSessionIds: failures });
}
