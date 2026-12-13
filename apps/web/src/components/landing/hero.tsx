import Link from "next/link";
import { ArrowRight, ArrowUpRight, Check, ChevronRight, Github, Sparkles } from "lucide-react";
import { DemoWindow } from "./demo-window";
import { ImportWidget } from "./import-widget";

const facts = [
  "Public GitHub repositories",
  "Isolated cloud sandboxes",
  "No local installation",
];

const strip = [
  { value: "Any stack", label: "Next.js, Vite, Astro, Fastify and more" },
  { value: "Zero setup", label: "Package manager detected for you" },
  { value: "Isolated", label: "Repository code never touches the app" },
  { value: "Open source", label: "Apache-2.0, built in public" },
];

export function Hero() {
  return (
    <section className="noise relative overflow-hidden pb-16 pt-[104px] sm:pt-[124px]">
      <div className="grid-backdrop pointer-events-none absolute inset-0" aria-hidden />
      <div
        className="pointer-events-none absolute -top-40 left-1/2 size-[620px] -translate-x-1/2 rounded-full bg-[#72f5d1]/[0.09] blur-[150px]"
        aria-hidden
      />
      <div
        className="pointer-events-none absolute right-0 top-40 size-[460px] rounded-full bg-[#4b6bff]/[0.09] blur-[130px]"
        aria-hidden
      />

      <div className="relative mx-auto max-w-7xl px-5 sm:px-8">
        <div className="grid items-center gap-14 lg:grid-cols-[minmax(0,1.02fr)_minmax(0,0.98fr)] lg:gap-12">
          <div className="animate-rise">
            <a
              href="#how-it-works"
              className="group inline-flex items-center gap-2 rounded-full border border-[#72f5d1]/20 bg-[#72f5d1]/[0.055] py-1 pl-1 pr-2.5 text-[11px] font-medium text-[#9af9df] transition hover:border-[#72f5d1]/40"
            >
              <span className="flex items-center gap-1.5 rounded-full bg-[#72f5d1]/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-[#72f5d1]">
                <Sparkles size={10} /> Beta
              </span>
              Your cloud dev environment
              <ChevronRight size={12} className="transition group-hover:translate-x-0.5" />
            </a>

            <h1 className="mt-7 text-[clamp(2.6rem,6.2vw,4.6rem)] font-semibold leading-[1.02] tracking-[-0.045em] text-white">
              Your code.
              <br />
              <span className="text-gradient">Running in seconds.</span>
            </h1>

            <p className="mt-6 max-w-[520px] text-[15px] leading-7 text-slate-400 sm:text-base">
              Turn any GitHub repository into a live, shareable preview. We detect the setup, install
              dependencies in an isolated sandbox, and open the app in your browser.
            </p>

            <div className="mt-8">
              <ImportWidget />
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2.5 text-[11.5px] text-slate-500">
              {facts.map((fact) => (
                <span key={fact} className="inline-flex items-center gap-1.5">
                  <Check size={13} className="text-[#72f5d1]" /> {fact}
                </span>
              ))}
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                href="/signup"
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#72f5d1] px-5 text-[13px] font-semibold text-[#04100d] transition hover:bg-[#9af9df] hover:shadow-[0_10px_40px_-12px_rgba(114,245,209,.8)]"
              >
                Start for free <ArrowRight size={15} />
              </Link>
              <a
                href="https://github.com/Fiandriananaprime/Repo_preview"
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-11 items-center gap-2 rounded-xl border border-white/[0.1] bg-white/[0.02] px-5 text-[13px] font-medium text-slate-300 transition hover:border-white/20 hover:bg-white/[0.05] hover:text-white"
              >
                <Github size={15} /> View source <ArrowUpRight size={13} className="text-slate-500" />
              </a>
            </div>
          </div>

          <div className="animate-rise relative" style={{ animationDelay: "140ms" }}>
            <div className="absolute -inset-6 rounded-[36px] bg-[#72f5d1]/[0.05] blur-3xl" aria-hidden />
            <DemoWindow />
          </div>
        </div>

        <div className="animate-rise mt-20 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-white/[0.07] bg-white/[0.05] sm:mt-24 lg:grid-cols-4" style={{ animationDelay: "240ms" }}>
          {strip.map((item) => (
            <div key={item.value} className="bg-[#060a10] px-5 py-4">
              <p className="text-[15px] font-semibold tracking-tight text-white">{item.value}</p>
              <p className="mt-1 text-[11px] leading-relaxed text-slate-500">{item.label}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
