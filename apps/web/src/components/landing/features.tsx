import {
  ArrowUpRight,
  Box,
  GitBranch,
  Layers,
  Link2,
  Lock,
  ShieldCheck,
  Sparkles,
  TerminalSquare,
  Users,
  Zap,
} from "lucide-react";
import { Reveal } from "./reveal";

const detection = ["pnpm-lock.yaml", "Dockerfile", "vercel.json", "tsconfig.json"];

export function Features() {
  return (
    <section id="features" className="relative border-y border-white/[0.06] bg-[#060a10]">
      <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-24">
        <Reveal className="max-w-2xl">
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#72f5d1]">Features</p>
          <h2 className="mt-4 text-3xl font-semibold tracking-[-0.035em] text-white sm:text-[40px] sm:leading-[1.1]">
            Everything between a link
            <br className="hidden sm:block" /> and a running app.
          </h2>
          <p className="mt-4 max-w-xl text-sm leading-7 text-slate-400">
            Repo Preview reads your project the way a developer would: the manifest, the lockfile, the
            scripts, the port. Then it does the boring part.
          </p>
        </Reveal>

        <div className="mt-12 grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {/* any repository */}
          <Reveal className="lg:col-span-2">
            <article className="surface-card group h-full overflow-hidden p-6 sm:p-7">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <span className="grid size-10 place-items-center rounded-xl border border-[#72f5d1]/20 bg-[#72f5d1]/[0.07] text-[#72f5d1]">
                    <Layers size={17} />
                  </span>
                  <h3 className="mt-5 text-base font-semibold text-white">Any repository</h3>
                  <p className="mt-2 max-w-md text-[13px] leading-6 text-slate-400">
                    Frontends, full-stack apps, monorepos and API services. Repo Preview finds the package
                    manager and the start command without a config file.
                  </p>
                </div>
              </div>

              <div className="mt-7 grid gap-2 sm:grid-cols-[1fr_auto_1fr] sm:items-center">
                <div className="rounded-xl border border-white/[0.07] bg-black/25 p-3">
                  <p className="mb-2 flex items-center gap-1.5 font-mono text-[10px] text-slate-500">
                    <GitBranch size={11} /> /owner/awesome-app
                  </p>
                  {detection.map((file, index) => (
                    <div
                      key={file}
                      className="flex items-center justify-between border-t border-white/[0.04] py-1.5 font-mono text-[10px]"
                      style={{ animationDelay: `${index * 80}ms` }}
                    >
                      <span className="text-slate-400">{file}</span>
                      <span className="text-[#72f5d1]/70">found</span>
                    </div>
                  ))}
                </div>
                <span className="hidden justify-self-center text-slate-700 sm:block">→</span>
                <div className="rounded-xl border border-[#72f5d1]/20 bg-[#72f5d1]/[0.04] p-3">
                  <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#72f5d1]">
                    Detected
                  </p>
                  <dl className="space-y-1.5 text-[11px]">
                    {[
                      ["Package manager", "pnpm 9"],
                      ["Runtime", "Node 22"],
                      ["Start command", "pnpm dev"],
                      ["Port", "3000"],
                    ].map(([key, value]) => (
                      <div key={key} className="flex items-center justify-between gap-2">
                        <dt className="text-slate-500">{key}</dt>
                        <dd className="font-mono text-slate-200">{value}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              </div>
            </article>
          </Reveal>

          {/* zero setup */}
          <Reveal delay={60}>
            <article className="surface-card h-full p-6">
              <span className="grid size-10 place-items-center rounded-xl border border-white/10 bg-white/[0.04] text-[#8ab4ff]">
                <Zap size={17} />
              </span>
              <h3 className="mt-5 text-base font-semibold text-white">Zero setup</h3>
              <p className="mt-2 text-[13px] leading-6 text-slate-400">
                No Node version dance, no global installs. The environment is prepared for you in the cloud.
              </p>
              <div className="mt-5 rounded-xl border border-white/[0.07] bg-black/35 p-3 font-mono text-[10px] leading-[1.9]">
                <p className="text-[#72f5d1]">$ npm i -g nothing</p>
                <p className="text-slate-600">→ environment ready</p>
                <p className="text-slate-600">→ lockfile respected</p>
              </div>
            </article>
          </Reveal>

          {/* isolation */}
          <Reveal delay={60}>
            <article className="surface-card h-full p-6">
              <span className="grid size-10 place-items-center rounded-xl border border-white/10 bg-white/[0.04] text-[#72f5d1]">
                <ShieldCheck size={17} />
              </span>
              <h3 className="mt-5 text-base font-semibold text-white">Isolated by design</h3>
              <p className="mt-2 text-[13px] leading-6 text-slate-400">
                Untrusted repository code runs in a disposable sandbox, away from the app server and its secrets.
              </p>
              <div className="mt-5 flex items-center gap-2 rounded-xl border border-white/[0.07] bg-black/30 p-3">
                <Box size={13} className="text-slate-500" />
                <div className="h-1 flex-1 overflow-hidden rounded-full bg-white/10">
                  <div className="h-full w-[72%] rounded-full bg-gradient-to-r from-[#72f5d1] to-[#8ab4ff]" />
                </div>
                <Lock size={12} className="text-[#72f5d1]" />
              </div>
            </article>
          </Reveal>

          {/* live url */}
          <Reveal delay={120}>
            <article className="surface-card h-full p-6">
              <span className="grid size-10 place-items-center rounded-xl border border-white/10 bg-white/[0.04] text-[#8ab4ff]">
                <Link2 size={17} />
              </span>
              <h3 className="mt-5 text-base font-semibold text-white">A real preview URL</h3>
              <p className="mt-2 text-[13px] leading-6 text-slate-400">
                Open the project in a real browser tab and share the link with your team.
              </p>
              <div className="mt-5 flex items-center gap-2 rounded-lg border border-white/[0.08] bg-black/35 px-3 py-2 font-mono text-[10px] text-slate-400">
                <Lock size={10} className="text-[#72f5d1]" />
                <span className="truncate">preview.repo.dev/awesome-app</span>
              </div>
            </article>
          </Reveal>

          {/* sync */}
          <Reveal delay={120}>
            <article className="surface-card h-full p-6">
              <span className="grid size-10 place-items-center rounded-xl border border-white/10 bg-white/[0.04] text-[#72f5d1]">
                <GitBranch size={17} />
              </span>
              <h3 className="mt-5 text-base font-semibold text-white">Safe upstream sync</h3>
              <p className="mt-2 text-[13px] leading-6 text-slate-400">
                Local edits are checked before an update. Nothing is overwritten silently.
              </p>
              <div className="mt-5 space-y-1 font-mono text-[10px]">
                <p className="rounded bg-[#72f5d1]/[0.06] px-2 py-1 text-[#72f5d1]">+ upstream/fix: 4 files</p>
                <p className="rounded bg-rose-500/[0.06] px-2 py-1 text-rose-300">- local change: review</p>
              </div>
            </article>
          </Reveal>

          {/* speed */}
          <Reveal delay={180}>
            <article className="surface-card relative h-full overflow-hidden p-6">
              <span className="grid size-10 place-items-center rounded-xl border border-white/10 bg-white/[0.04] text-[#72f5d1]">
                <TerminalSquare size={17} />
              </span>
              <h3 className="mt-5 text-base font-semibold text-white">Built for exploring</h3>
              <p className="mt-2 text-[13px] leading-6 text-slate-400">
                Keep projects saved, jump back in, and read the code while the preview runs.
              </p>
              <div className="mt-5 flex items-center gap-2 text-[11px] text-slate-500">
                <Sparkles size={12} className="text-[#72f5d1]" /> Works on a phone, tablet or laptop
              </div>
              <a
                href="#how-it-works"
                className="mt-4 inline-flex items-center gap-1 text-[12px] font-medium text-slate-300 hover:text-white"
              >
                See the flow <ArrowUpRight size={12} />
              </a>
            </article>
          </Reveal>

          {/* share */}
          <Reveal delay={180} className="lg:col-span-2">
            <article className="surface-card relative h-full overflow-hidden p-6">
              <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
                <div className="max-w-md">
                  <span className="grid size-10 place-items-center rounded-xl border border-white/10 bg-white/[0.04] text-[#8ab4ff]">
                    <Users size={17} />
                  </span>
                  <h3 className="mt-5 text-base font-semibold text-white">Share in one click</h3>
                  <p className="mt-2 text-[13px] leading-6 text-slate-400">
                    Send the preview URL to a teammate, open it on your phone, or keep it in your saved projects.
                  </p>
                </div>
                <div className="w-full max-w-[240px] shrink-0 rounded-xl border border-white/[0.08] bg-black/30 p-3">
                  <p className="text-[9px] uppercase tracking-[0.14em] text-slate-600">Preview link</p>
                  <div className="mt-2 flex items-center gap-2 rounded-lg border border-white/[0.08] bg-black/40 px-2.5 py-2">
                    <span className="min-w-0 flex-1 truncate font-mono text-[10px] text-slate-400">
                      preview.repo.dev/app
                    </span>
                    <span className="rounded bg-[#72f5d1] px-1.5 py-0.5 text-[9px] font-bold text-[#04100d]">
                      Copy
                    </span>
                  </div>
                  <div className="mt-2 flex items-center gap-1.5">
                    <span className="grid size-5 place-items-center rounded-full bg-[#72f5d1]/20 text-[8px] font-bold text-[#72f5d1]">
                      A
                    </span>
                    <span className="grid size-5 place-items-center rounded-full bg-[#8ab4ff]/20 text-[8px] font-bold text-[#8ab4ff]">
                      M
                    </span>
                    <span className="grid size-5 place-items-center rounded-full bg-white/10 text-[8px] font-bold text-slate-300">
                      +3
                    </span>
                    <span className="ml-1 text-[10px] text-slate-600">watching</span>
                  </div>
                </div>
              </div>
            </article>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
