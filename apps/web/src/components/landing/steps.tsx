import { Github, Layers, MonitorPlay, ShieldCheck } from "lucide-react";
import { Reveal } from "./reveal";

const steps = [
  {
    number: "01",
    icon: Github,
    title: "Connect a repository",
    text: "Paste a GitHub URL. Repo Preview reads the project structure and detects its package manager.",
    detail: "public repos · no config file",
  },
  {
    number: "02",
    icon: Layers,
    title: "Launch in the cloud",
    text: "Dependencies install inside an isolated environment. The dev server starts without touching your machine.",
    detail: "sandbox · secrets excluded",
  },
  {
    number: "03",
    icon: MonitorPlay,
    title: "Explore instantly",
    text: "Open a live browser preview, keep projects saved, and sync upstream changes safely.",
    detail: "shareable URL · saved projects",
  },
];

export function Steps() {
  return (
    <section id="how-it-works" className="relative">
      <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-28">
        <div className="grid gap-12 lg:grid-cols-[0.85fr_1.15fr] lg:gap-16">
          <Reveal>
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#72f5d1]">Simple by design</p>
            <h2 className="mt-4 text-3xl font-semibold tracking-[-0.035em] text-white sm:text-[40px] sm:leading-[1.1]">
              From repository to
              <br />
              running app.
            </h2>
            <p className="mt-5 max-w-md text-sm leading-7 text-slate-400">
              Skip the setup ritual. Spend your time exploring the code and seeing the product, instead of
              installing dependencies for an hour.
            </p>
            <div className="mt-8 inline-flex items-center gap-2.5 rounded-xl border border-white/[0.08] bg-white/[0.02] px-4 py-3">
              <ShieldCheck size={15} className="text-[#72f5d1]" />
              <p className="text-[11.5px] leading-relaxed text-slate-400">
                Every step keeps your local files untouched.
              </p>
            </div>
          </Reveal>

          <div className="relative">
            <div
              className="pointer-events-none absolute left-[27px] top-6 h-[calc(100%-48px)] w-px bg-gradient-to-b from-[#72f5d1]/50 via-white/10 to-transparent max-sm:left-5"
              aria-hidden
            />
            <ol className="space-y-3">
              {steps.map((step, index) => (
                <Reveal key={step.number} delay={index * 90} as="li">
                  <div className="group relative flex gap-5 rounded-2xl border border-transparent p-4 transition hover:border-white/[0.08] hover:bg-white/[0.025]">
                    <span className="relative z-10 grid size-[54px] shrink-0 place-items-center rounded-2xl border border-[#72f5d1]/20 bg-[#08120f] text-[#72f5d1] shadow-[0_0_0_6px_#05080c] max-sm:size-10 max-sm:rounded-xl">
                      <step.icon size={19} />
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="font-mono text-[11px] text-[#72f5d1]/70">{step.number}</span>
                        <h3 className="text-[15px] font-semibold text-white">{step.title}</h3>
                      </div>
                      <p className="mt-2 max-w-md text-[13px] leading-6 text-slate-400">{step.text}</p>
                      <p className="mt-2.5 font-mono text-[10px] text-slate-600">{step.detail}</p>
                    </div>
                  </div>
                </Reveal>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </section>
  );
}
