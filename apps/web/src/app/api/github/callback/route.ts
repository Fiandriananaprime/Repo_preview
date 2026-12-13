import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getGithubUserLogin, verifyGithubInstallation, verifyGithubUserInstallation } from "@/lib/github-app";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const state = url.searchParams.get("state") ?? "";
  const installationId = url.searchParams.get("installation_id") ?? "";
  const setupAction = url.searchParams.get("setup_action");
  const cookieStore = await cookies();
  const expected = cookieStore.get("github_install_state")?.value ?? "";
  cookieStore.delete("github_install_state");

  const stateBytes = Buffer.from(state);
  const expectedBytes = Buffer.from(expected);
  const safeState = /^[A-Za-z0-9_-]{43}$/.test(state) &&
    /^[A-Za-z0-9_-]{43}$/.test(expected) &&
    stateBytes.length === expectedBytes.length &&
    timingSafeEqual(stateBytes, expectedBytes);
  if (!safeState || !/^\d{1,20}$/.test(installationId) || setupAction === "request") {
    return NextResponse.redirect(new URL("/dashboard?github=not-connected", url.origin));
  }

  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getClaims();
  const userId = auth?.claims?.sub;
  if (authError || typeof userId !== "string") return NextResponse.redirect(new URL("/login", url.origin));

  try {
    // The App JWT only proves that the installation belongs to this GitHub App.
    // It does NOT prove that the current Repo Preview user controls that installation.
    // Require a verified, linked GitHub identity for personal-account installations.
    const { data: userData, error: userError } = await supabase.auth.getUser();
    if (userError || !userData.user || userData.user.id !== userId) throw new Error("Could not verify the signed-in user.");
    const githubIdentity = userData.user.identities?.find((identity) => identity.provider === "github");
    const identityData = githubIdentity?.identity_data as { login?: string; user_name?: string } | undefined;
    const linkedGithubLogin = identityData?.login ?? identityData?.user_name;
    const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
    const githubAccessToken = sessionData.session?.provider_token;
    if (sessionError || !linkedGithubLogin || !githubAccessToken) {
      throw new Error("Sign in with GitHub or reconnect GitHub OAuth before installing the GitHub App.");
    }

    const [oauthLogin, installation, userInstallation] = await Promise.all([
      getGithubUserLogin(githubAccessToken),
      verifyGithubInstallation(installationId),
      verifyGithubUserInstallation(installationId, githubAccessToken),
    ]);
    const accountLogin = installation.account?.login;
    if (!accountLogin || oauthLogin.toLowerCase() !== linkedGithubLogin.toLowerCase() ||
        String(installation.id) !== String(userInstallation.id) ||
        accountLogin.toLowerCase() !== String(userInstallation.account?.login ?? "").toLowerCase() ||
        installation.account?.type !== userInstallation.account?.type) {
      throw new Error("The signed-in GitHub user does not have access to this installation.");
    }
    const admin = createAdminClient();
    const { error } = await admin.from("github_app_installations").upsert({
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
