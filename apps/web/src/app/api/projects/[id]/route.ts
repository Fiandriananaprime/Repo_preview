import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getProjectSandbox } from "@/lib/sandbox";

export const runtime = "nodejs";
export const maxDuration = 30;

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getClaims();
  if (authError || typeof auth?.claims?.sub !== "string") return NextResponse.json({ error: "Authentication required." }, { status: 401 });

  const { data: project } = await supabase.from("projects").select("id").eq("id", id).single();
  if (!project) return NextResponse.json({ error: "Project not found." }, { status: 404 });
  const { data: session } = await supabase.from("sandbox_sessions").select("id").eq("project_id", id).maybeSingle();

  try {
    const sandbox = await getProjectSandbox(id);
    await sandbox.delete();
  } catch (error) {
    console.error("Sandbox deletion failed", error);
    return NextResponse.json({ error: "Could not delete the isolated sandbox. The project was kept so you can retry safely." }, { status: 502 });
  }

  const { error } = await supabase.from("projects").delete().eq("id", id);
  if (error) return NextResponse.json({ error: "Sandbox deleted, but the project record could not be removed." }, { status: 500 });
  return NextResponse.json({ deleted: true, sessionId: session?.id ?? null });
}
