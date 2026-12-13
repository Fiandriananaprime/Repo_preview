import type { createClient } from "@/lib/supabase/server";

type ServerSupabase = Awaited<ReturnType<typeof createClient>>;

export async function writeProjectNotification(
  supabase: ServerSupabase,
  input: {
    ownerId: string;
    projectId?: string | null;
    previewId?: string | null;
    type: "preview_started" | "preview_stopped" | "preview_expired" | "preview_failed" | "sync_completed" | "sync_failed" | "system";
    title: string;
    message: string;
  },
) {
  try {
    await supabase.from("project_notifications").insert({
      owner_id: input.ownerId,
      project_id: input.projectId ?? null,
      preview_id: input.previewId ?? null,
      notification_type: input.type,
      title: input.title.slice(0, 120),
      message: input.message.slice(0, 500),
    });
  } catch {
    // Telemetry must never break preview lifecycle operations.
  }
}

export async function recordPreviewUsage(
  supabase: ServerSupabase,
  input: {
    ownerId: string;
    projectId: string;
    previewId?: string | null;
    kind: "main" | "branch";
    event: "started" | "stopped" | "expired" | "failed";
    durationSeconds?: number;
    occurredAt?: string;
  },
) {
  try {
    await supabase.from("preview_usage_events").insert({
      owner_id: input.ownerId,
      project_id: input.projectId,
      preview_id: input.previewId ?? null,
      preview_kind: input.kind,
      event_type: input.event,
      vcpus: 1,
      duration_seconds: Math.max(0, Math.floor(input.durationSeconds ?? 0)),
      ...(input.occurredAt ? { occurred_at: input.occurredAt } : {}),
    });
  } catch {
    // Usage telemetry is best-effort and never blocks the product operation.
  }
}

export function elapsedSeconds(startedAt: string | null | undefined, endedAt = Date.now()) {
  if (!startedAt) return 0;
  const started = new Date(startedAt).getTime();
  if (!Number.isFinite(started)) return 0;
  return Math.max(0, Math.floor((endedAt - started) / 1000));
}
