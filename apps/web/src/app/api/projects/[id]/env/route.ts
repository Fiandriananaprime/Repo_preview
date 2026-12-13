import { NextResponse } from "next/server";
import { readBoundedJson } from "@/lib/read-bounded-json";
import { getOwnedProject } from "@/lib/project-sandbox";
import { encryptEnvironmentValue, validateEnvironmentVariables } from "@/lib/env-secrets";

export const runtime = "nodejs";
export const maxDuration = 20;

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const access = await getOwnedProject(id);
  if ("error" in access) return NextResponse.json({ error: access.error }, { status: access.status });

  const { data, error } = await access.supabase
    .from("project_environment_variables")
    .select("name,updated_at")
    .eq("project_id", id)
    .order("name");
  if (error) return NextResponse.json({ error: "Could not load environment variable names. Apply the project console migration first." }, { status: 500 });
  return NextResponse.json({ variables: data ?? [] });
}

export async function PUT(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const access = await getOwnedProject(id);
  if ("error" in access) return NextResponse.json({ error: access.error }, { status: access.status });

  const parsed = await readBoundedJson<{ variables?: unknown }>(request, 700000);
  if (!parsed.ok) return NextResponse.json({ error: parsed.reason === "too_large" ? "Request body is too large." : "Invalid JSON body." }, { status: parsed.reason === "too_large" ? 413 : 400 });
  const body = parsed.data;
  const variables = validateEnvironmentVariables(body.variables);
  if (!variables || Object.keys(variables).length === 0) {
    return NextResponse.json({ error: "Provide up to 64 valid environment variables. Names must use letters, digits and underscores." }, { status: 400 });
  }

  let rows: { project_id: string; name: string; encrypted_value: string; updated_at: string }[];
  try {
    const now = new Date().toISOString();
    rows = Object.entries(variables).map(([name, value]) => ({
      project_id: id,
      name,
      encrypted_value: encryptEnvironmentValue(value),
      updated_at: now,
    }));
  } catch {
    return NextResponse.json({ error: "Environment encryption is not configured. Set ENV_ENCRYPTION_KEY to a random 32-byte key." }, { status: 503 });
  }

  const { error } = await access.supabase
    .from("project_environment_variables")
    .upsert(rows, { onConflict: "project_id,name" });
  if (error) return NextResponse.json({ error: "Could not save environment variables. Apply the project console migration first." }, { status: 500 });
  return NextResponse.json({ saved: rows.length });
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const access = await getOwnedProject(id);
  if ("error" in access) return NextResponse.json({ error: access.error }, { status: access.status });
  const name = new URL(request.url).searchParams.get("name");
  if (!name || !/^[A-Za-z_][A-Za-z0-9_]{0,63}$/.test(name)) {
    return NextResponse.json({ error: "A valid variable name is required." }, { status: 400 });
  }
  const { error } = await access.supabase
    .from("project_environment_variables")
    .delete()
    .eq("project_id", id)
    .eq("name", name);
  if (error) return NextResponse.json({ error: "Could not delete the environment variable." }, { status: 500 });
  return NextResponse.json({ deleted: true });
}
