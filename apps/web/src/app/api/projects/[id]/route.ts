import { NextResponse } from "next/server";
import { Sandbox } from "@vercel/sandbox";
import { createClient } from "@/lib/supabase/server";
import { sandboxName } from "@/lib/sandbox";

export const runtime = "nodejs";
export const maxDuration = 60;

async function deleteSandboxIfPresent(name: string) {
  try {
    const sandbox = await Sandbox.get({ name });
    await sandbox.stop().catch(() => undefined);
    await sandbox.delete();
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (/not found|404|does not exist|not running|expired|deleted/i.test(message)) return;
    throw error;
  }
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: "Invalid project id." }, { status: 400 });

  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getClaims();
  if (authError || typeof auth?.claims?.sub !== "string") {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const { data: project } = await supabase.from("projects").select("id").eq("id", id).single();
  if (!project) return NextResponse.json({ error: "Project not found." }, { status: 404 });

  const { data: previews, error: previewError } = await supabase
    .from("project_previews")
    .select("id,sandbox_name")
    .eq("project_id", id);
  if (previewError) return NextResponse.json({ error: "Could not inspect branch previews. Apply the project console migration first." }, { status: 500 });

  try {
    for (const preview of previews ?? []) await deleteSandboxIfPresent(preview.sandbox_name);
    await deleteSandboxIfPresent(sandboxName(id));
  } catch (error) {
    console.error("Sandbox deletion failed", error);
    return NextResponse.json({
      error: "Could not delete every isolated Sandbox. The project was kept so you can retry safely.",
    }, { status: 502 });
  }

  const screenshotPaths = [
    `${id}/latest.png`,
    ...(previews ?? []).map((preview) => `${id}/branches/${preview.id}/latest.png`),
  ];
  const { error: screenshotError } = await supabase.storage.from("project-screenshots").remove(screenshotPaths);
  if (screenshotError) {
    return NextResponse.json({ error: "Sandboxes were deleted, but project screenshots could not be cleaned up. Retry project deletion." }, { status: 502 });
  }

  const { error } = await supabase.from("projects").delete().eq("id", id);
  if (error) return NextResponse.json({ error: "Sandboxes deleted, but the project record could not be removed." }, { status: 500 });
  return NextResponse.json({ deleted: true, branchPreviews: previews?.length ?? 0 });
}
