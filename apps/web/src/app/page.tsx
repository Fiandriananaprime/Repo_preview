import { AccountMenu } from "@/components/account-menu";
import { Cta } from "@/components/landing/cta";
import { Faq } from "@/components/landing/faq";
import { Features } from "@/components/landing/features";
import { Frameworks } from "@/components/landing/frameworks";
import { Hero } from "@/components/landing/hero";
import { Security } from "@/components/landing/security";
import { SiteFooter } from "@/components/landing/site-footer";
import { SiteHeader } from "@/components/landing/site-header";
import { Steps } from "@/components/landing/steps";
import { createClient } from "@/lib/supabase/server";

export default async function LandingPage() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims as
    | {
        email?: string;
        user_metadata?: { full_name?: string; name?: string; avatar_url?: string; picture?: string };
      }
    | undefined;
  const userName =
    claims?.user_metadata?.full_name || claims?.user_metadata?.name || claims?.email?.split("@")[0] || "Developer";
  const avatarUrl = claims?.user_metadata?.avatar_url || claims?.user_metadata?.picture;

  return (
    <>
      <SiteHeader
        account={
          claims ? <AccountMenu userName={userName} email={claims.email || ""} avatarUrl={avatarUrl} /> : null
        }
      />
      <main className="relative overflow-x-clip">
        <Hero />
        <Frameworks />
        <Features />
        <Steps />
        <Security />
        <Faq />
        <Cta />
      </main>
      <SiteFooter />
    </>
  );
}
