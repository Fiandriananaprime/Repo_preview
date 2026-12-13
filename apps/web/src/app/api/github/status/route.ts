import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

export async function GET() {
  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getClaims();
  const userId = auth?.claims?.sub;
  if (authError || typeof userId !== "string") return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const { data, error } = await supabase.from("github_app_installations")
    .select("account_login,account_type,created_at")
    .eq("owner_id", userId)
    .maybeSingle();
  if (error) return NextResponse.json({ error: "Could not load GitHub App connection." }, { status: 500 });
  return NextResponse.json({ connected: Boolean(data), installation: data ?? null });
}
