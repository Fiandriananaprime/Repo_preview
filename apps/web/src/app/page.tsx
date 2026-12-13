import { Cta } from "@/components/landing/cta";
import { Faq } from "@/components/landing/faq";
import { Features } from "@/components/landing/features";
import { Frameworks } from "@/components/landing/frameworks";
import { Hero } from "@/components/landing/hero";
import { Security } from "@/components/landing/security";
import { SiteFooter } from "@/components/landing/site-footer";
import { SiteHeader } from "@/components/landing/site-header";
import { Steps } from "@/components/landing/steps";

export default function LandingPage() {
  return (
    <>
      <SiteHeader />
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
