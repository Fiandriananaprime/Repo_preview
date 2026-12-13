import { createClient } from "@/lib/supabase/server";
import { getProjectSandbox, SANDBOX_CWD } from "@/lib/sandbox";

export async function getOwnedSandbox(projectId: string) {
  if (!/^[0-9a-f-]{36}$/i.test(projectId)) return { error: "Invalid project id.", status: 400 } as const;
  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getClaims();
  const userId = auth?.claims?.sub;
  if (authError || typeof userId !== "string") return { error: "Authentication required.", status: 401 } as const;

  const { data: project, error } = await supabase
    .from("projects")
    .select("id,repository_name")
    .eq("id", projectId)
    .single();
  if (error || !project) return { error: "Project not found.", status: 404 } as const;

  const { data: session } = await supabase
    .from("sandbox_sessions")
    .select("id,status")
    .eq("project_id", projectId)
    .single();
  if (!session) return { error: "Sandbox not found for this project.", status: 404 } as const;

  try {
    const sandbox = await getProjectSandbox(projectId);
    return {
      supabase,
      project,
      session,
      sandbox,
      cwd: `${SANDBOX_CWD}/${project.repository_name}`,
    } as const;
  } catch {
    return { error: "Could not connect to the project sandbox.", status: 502 } as const;
  }
}

export function safeProjectPath(value: unknown) {
  if (typeof value !== "string" || value.length < 1 || value.length > 500 || value.includes("\\0")) return null;
  const normalized = value.replaceAll("\\", "/").replace(/^\.\//, "");
  if (!normalized || normalized.startsWith("/") || /^[A-Za-z]:/.test(normalized)) return null;
  const parts = normalized.split("/");
  if (parts.some((part) => !part || part === "." || part === "..")) return null;
  if (parts.some((part) => part === ".git" || part === "node_modules")) return null;
  return parts.join("/");
}
