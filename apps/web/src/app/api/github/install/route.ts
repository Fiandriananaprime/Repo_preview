import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const slug = process.env.GITHUB_APP_SLUG;
  if (!slug) return NextResponse.json({ error: "Set GITHUB_APP_SLUG after creating the Repo Preview GitHub App." }, { status: 503 });

  const origin = new URL(request.url).origin;
  const supabase = await createClient();
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData.user) return NextResponse.redirect(new URL("/login", origin));

  const hasGithubIdentity = userData.user.identities?.some((identity) => identity.provider === "github");
  if (!hasGithubIdentity) {
    const { data, error } = await supabase.auth.linkIdentity({
      provider: "github",
      options: {
        redirectTo: new URL("/auth/callback?next=/dashboard", origin).toString(),
        scopes: "read:user user:email read:org",
      },
    });
    if (error || !data.url) {
      return NextResponse.redirect(new URL("/dashboard?github=oauth-link-error", origin));
    }
    return NextResponse.redirect(data.url);
  }

  const state = randomBytes(32).toString("base64url");
  const cookieStore = await cookies();
  cookieStore.set("github_install_state", state, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 10 * 60,
  });

  const url = new URL(`https://github.com/apps/${slug}/installations/new`);
  url.searchParams.set("state", state);
  return NextResponse.redirect(url);
}
