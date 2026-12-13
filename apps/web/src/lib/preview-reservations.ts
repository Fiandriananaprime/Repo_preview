import type { createClient } from "@/lib/supabase/server";

type ServerSupabaseClient = Awaited<ReturnType<typeof createClient>>;

type ReservationResult =
  | { reservationId: string; error?: never }
  | { reservationId: null; error: "limit" | "database" };

export async function reservePreviewSlot(
  supabase: ServerSupabaseClient,
  limit: number,
): Promise<ReservationResult> {
  const { data, error } = await supabase.rpc("reserve_preview_slot", { p_limit: limit });
  if (error) return { reservationId: null, error: "database" };
  if (typeof data !== "string") return { reservationId: null, error: "limit" };
  return { reservationId: data };
}

export async function releasePreviewSlot(
  supabase: ServerSupabaseClient,
  reservationId: string,
): Promise<void> {
  const { error } = await supabase.rpc("release_preview_slot", { p_reservation_id: reservationId });
  if (error) console.error("Could not release preview quota reservation", error);
}

export async function reserveProjectImportSlot(
  supabase: ServerSupabaseClient,
  projectId: string,
  limit: number,
): Promise<ReservationResult> {
  const { data, error } = await supabase.rpc("reserve_project_import_slot", { p_project_id: projectId, p_limit: limit });
  if (error) return { reservationId: null, error: "database" };
  if (typeof data !== "string") return { reservationId: null, error: "limit" };
  return { reservationId: data };
}

export async function releaseProjectImportSlot(
  supabase: ServerSupabaseClient,
  reservationId: string,
): Promise<void> {
  const { error } = await supabase.rpc("release_project_import_slot", { p_reservation_id: reservationId });
  if (error) console.error("Could not release project import quota reservation", error);
}
