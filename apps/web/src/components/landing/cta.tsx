import Link from "next/link";
import { ArrowRight, Github, Sparkles } from "lucide-react";
import { Reveal } from "./reveal";

export function Cta() {
  return (
    <section className="relative px-5 pb-20 sm:px-8 sm:pb-24">
      <Reveal className="mx-auto max-w-7xl">
        <div className="noise relative overflow-hidden rounded-3xl border border-[#72f5d1]/15 bg-[radial-gradient(ellipse_at_50%_0%,rgba(114,245,209,.14),transparent_62%),#07100e] px-6 py-14 text-center sm:px-12 sm:py-16">
          <div className="grid-backdrop pointer-events-none absolute inset-0 opacity-60" aria-hidden />
          <div
            className="pointer-events-none absolute -left-10 top-10 size-40 rounded-full bg-[#8ab4ff]/10 blur-3xl"
            aria-hidden
          />
          <div className="relative">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#72f5d1]/25 bg-[#72f5d1]/[0.06] px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#72f5d1]">
              <Sparkles size={11} /> Get started
            </span>
            <h2 className="mx-auto mt-5 max-w-2xl text-3xl font-semibold tracking-[-0.04em] text-white sm:text-[44px] sm:leading-[1.06]">
              Stop installing. Start exploring.
            </h2>
            <p className="mx-auto mt-4 max-w-lg text-sm leading-7 text-slate-400">
              Create a free workspace and turn your next repository link into a running app.
            </p>
            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link
                href="/signup"
                className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#72f5d1] px-6 text-[13px] font-semibold text-[#04100d] transition hover:bg-[#9af9df] hover:shadow-[0_16px_50px_-16px_rgba(114,245,209,.9)] sm:w-auto"
              >
                Create your workspace <ArrowRight size={15} />
              </Link>
              <a
                href="https://github.com/Fiandriananaprime/Repo_preview"
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-white/[0.1] px-6 text-[13px] font-medium text-slate-300 transition hover:bg-white/[0.04] hover:text-white sm:w-auto"
              >
                <Github size={15} /> Star on GitHub
              </a>
            </div>
            <p className="mt-5 text-[11px] text-slate-600">Free during beta · No card required · Open source</p>
          </div>
        </div>
      </Reveal>
    </section>
  );
}
