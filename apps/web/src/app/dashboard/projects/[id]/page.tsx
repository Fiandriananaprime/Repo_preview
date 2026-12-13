import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ProjectConsole } from "@/components/project-console";

export default async function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getClaims();
  if (authError || typeof auth?.claims?.sub !== "string") redirect("/login");

  const { data: project } = await supabase
    .from("projects")
    .select("id,name,repository_url,repository_owner,repository_name,default_branch")
    .eq("id", id)
    .single();
  if (!project) notFound();

  const { data: session } = await supabase
    .from("sandbox_sessions")
    .select("status,preview_url,preview_port,expires_at")
    .eq("project_id", id)
    .maybeSingle();

  return <ProjectConsole project={project} initialSession={session} />;
}
