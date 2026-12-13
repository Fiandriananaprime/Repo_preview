import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { verifyGithubInstallation } from "@/lib/github-app";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const state = url.searchParams.get("state") ?? "";
  const installationId = url.searchParams.get("installation_id") ?? "";
  const setupAction = url.searchParams.get("setup_action");
  const cookieStore = await cookies();
  const expected = cookieStore.get("github_install_state")?.value ?? "";
  cookieStore.delete("github_install_state");

  const safeState = Boolean(state && expected && state.length === expected.length &&
    timingSafeEqual(Buffer.from(state), Buffer.from(expected)));
  if (!safeState || !/^\d{1,20}$/.test(installationId) || setupAction === "request") {
    return NextResponse.redirect(new URL("/dashboard?github=not-connected", url.origin));
  }

  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getClaims();
  const userId = auth?.claims?.sub;
  if (authError || typeof userId !== "string") return NextResponse.redirect(new URL("/login", url.origin));

  try {
    const installation = await verifyGithubInstallation(installationId);
    const accountLogin = installation.account?.login;
    if (!accountLogin) throw new Error("GitHub installation account was missing.");
    const { error } = await supabase.from("github_app_installations").upsert({
      owner_id: userId,
      installation_id: String(installation.id),
      account_login: accountLogin,
      account_type: installation.account?.type ?? "User",
      updated_at: new Date().toISOString(),
    }, { onConflict: "owner_id" });
    if (error) throw error;
    return NextResponse.redirect(new URL("/dashboard?github=connected", url.origin));
  } catch {
    return NextResponse.redirect(new URL("/dashboard?github=error", url.origin));
  }
}
