import { NextResponse } from "next/server";
import { readBoundedJson } from "@/lib/read-bounded-json";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const maxDuration = 15;

async function getAuthenticatedClient() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (error || typeof userId !== "string") return null;
  return { supabase, userId };
}

export async function GET() {
  const auth = await getAuthenticatedClient();
  if (!auth) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const { data, error } = await auth.supabase
    .from("project_notifications")
    .select("id,project_id,notification_type,title,message,read_at,created_at")
    .order("created_at", { ascending: false })
    .limit(30);
  if (error) return NextResponse.json({ error: "Could not load notifications." }, { status: 500 });
  return NextResponse.json({ notifications: data ?? [] });
}

export async function PATCH(request: Request) {
  const auth = await getAuthenticatedClient();
  if (!auth) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const parsed = await readBoundedJson<{ id?: unknown; all?: unknown }>(request, 8192);
  if (!parsed.ok) return NextResponse.json({ error: parsed.reason === "too_large" ? "Request body is too large." : "Invalid JSON body." }, { status: parsed.reason === "too_large" ? 413 : 400 });
  const body = parsed.data;

  const query = auth.supabase.from("project_notifications").update({ read_at: new Date().toISOString() }).is("read_at", null);
  const result = body.all === true
    ? await query
    : typeof body.id === "string" && /^[0-9a-f-]{36}$/i.test(body.id)
      ? await auth.supabase.from("project_notifications").update({ read_at: new Date().toISOString() }).eq("id", body.id)
      : null;
  if (!result) return NextResponse.json({ error: "Provide a valid notification id or all: true." }, { status: 400 });
  if (result.error) return NextResponse.json({ error: "Could not update notifications." }, { status: 500 });
  return NextResponse.json({ updated: true });
}
