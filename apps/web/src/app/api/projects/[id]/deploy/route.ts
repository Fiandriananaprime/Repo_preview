import { NextResponse } from "next/server";
import { getOwnedProject } from "@/lib/project-sandbox";

export const runtime = "nodejs";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const access = await getOwnedProject(id);
  if ("error" in access) return NextResponse.json({ error: access.error }, { status: access.status });

  const destination = new URL("https://vercel.com/new/clone");
  destination.searchParams.set("repository-url", access.project.repository_url);
  destination.searchParams.set("project-name", access.project.repository_name.toLowerCase().replace(/[^a-z0-9-]/g, "-").slice(0, 52));
  destination.searchParams.set("repository-name", access.project.repository_name);
  return NextResponse.redirect(destination);
}
