import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getProjectSandbox } from "@/lib/sandbox";

export const runtime = "nodejs";
export const maxDuration = 30;

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getClaims();
  if (authError || typeof auth?.claims?.sub !== "string") return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const { data: project } = await supabase.from("projects").select("id").eq("id", id).single();
  if (!project) return NextResponse.json({ error: "Project not found." }, { status: 404 });
  const { data: session } = await supabase.from("sandbox_sessions").select("id").eq("project_id", id).single();
  if (!session) return NextResponse.json({ error: "Sandbox session not found." }, { status: 404 });
  try {
    const sandbox = await getProjectSandbox(id);
    await sandbox.stop();
    const { error } = await supabase.from("sandbox_sessions").update({
      status: "stopped",
      stopped_at: new Date().toISOString(),
      preview_url: null,
      preview_port: null,
      terminal_token_encrypted: null,
      expires_at: null,
    }).eq("id", session.id);
    if (error) return NextResponse.json({ error: "Sandbox stopped but status could not be saved." }, { status: 500 });
    return NextResponse.json({ status: "stopped" });
  } catch (error) {
    console.error("Sandbox stop failed", error);
    return NextResponse.json({ error: "Could not stop the sandbox." }, { status: 502 });
  }
}
