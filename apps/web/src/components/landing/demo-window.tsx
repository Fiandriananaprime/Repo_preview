"use client";

import { useEffect, useState } from "react";
import { Box, GitBranch, Play, RefreshCw, ShieldCheck, Sparkles, TerminalSquare } from "lucide-react";

const tabs = ["Preview", "Terminal", "Changes"] as const;
type Tab = (typeof tabs)[number];

const projects = [
  { name: "starter-next", meta: "Next.js", active: true },
  { name: "portfolio", meta: "Astro" },
  { name: "api-service", meta: "Fastify" },
];

const terminal = [
  { tone: "cmd", prompt: "$", text: "pnpm install --frozen-lockfile" },
  { tone: "dim", text: "Scope: all 4 workspace projects" },
  { tone: "ok", prefix: "✓", text: "Lockfile is up to date, resolution step done" },
  { tone: "ok", prefix: "✓", text: "Dependencies installed in 4.1s" },
  { tone: "cmd", prompt: "$", text: "pnpm dev --hostname 0.0.0.0" },
  { tone: "accent", prefix: "▲", text: "Next.js 16.0.7 · Turbopack" },
  { tone: "ok", prefix: "✓", text: "Ready in 1.2s on http://0.0.0.0:3000" },
  { tone: "dim", text: "Isolated sandbox · no secrets injected" },
];

const diff = [
  { sign: "+", tone: "add", text: "export const metadata = { title: 'Starter' };" },
  { sign: "+", tone: "add", text: "export default function Page() {" },
  { sign: "+", tone: "add", text: "  return <Hero headline=\"Ship faster\" />;" },
  { sign: "+", tone: "add", text: "}" },
  { sign: "-", tone: "del", text: "// previous placeholder content" },
  { sign: "~", tone: "ctx", text: "package.json · 3 add, 1 remove" },
];

export function DemoWindow() {
  const [tab, setTab] = useState<Tab>("Preview");
  const [lines, setLines] = useState(0);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (tab !== "Terminal" || lines >= terminal.length) return;
    const timer = setTimeout(() => setLines((value) => value + 1), 520);
    return () => clearTimeout(timer);
  }, [tab, lines]);

  useEffect(() => {
    const timer = setInterval(() => setTick((value) => (value + 1) % 100), 1600);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="relative">
      <div className="relative overflow-hidden rounded-2xl border border-white/[0.1] bg-[#080d13]/95 shadow-[0_50px_120px_-40px_rgba(0,0,0,.95)] backdrop-blur">
        {/* window chrome */}
        <div className="flex items-center gap-3 border-b border-white/[0.07] bg-white/[0.02] px-4 py-2.5">
          <div className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-[#ff5f57]/80" />
            <span className="size-2.5 rounded-full bg-[#febc2e]/80" />
            <span className="size-2.5 rounded-full bg-[#28c840]/80" />
          </div>
          <div className="flex min-w-0 flex-1 items-center gap-2 rounded-md border border-white/[0.06] bg-black/40 px-2.5 py-1">
            <ShieldCheck size={11} className="shrink-0 text-[#72f5d1]" />
            <span className="truncate font-mono text-[10px] text-slate-500">preview.repo.dev/starter-next</span>
          </div>
          <span className="hidden items-center gap-1.5 rounded-full border border-[#72f5d1]/25 bg-[#72f5d1]/[0.08] px-2 py-1 text-[9px] font-semibold uppercase tracking-[0.1em] text-[#72f5d1] sm:inline-flex">
            <span className="animate-pulse-ring size-1.5 rounded-full bg-[#72f5d1]" /> live
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-[150px_1fr]">
          {/* sidebar */}
          <div className="hidden border-r border-white/[0.06] bg-black/25 p-3 sm:block">
            <p className="mb-2 px-1 text-[9px] font-semibold uppercase tracking-[0.16em] text-slate-600">Projects</p>
            {projects.map((project) => (
              <div
                key={project.name}
                className={`mb-1 flex items-center gap-2 rounded-lg px-2 py-1.5 text-[10px] ${
                  project.active ? "bg-[#72f5d1]/[0.09] text-[#d6fff4]" : "text-slate-500"
                }`}
              >
                <Box size={11} className={project.active ? "text-[#72f5d1]" : "text-slate-600"} />
                <span className="truncate">{project.name}</span>
                {project.active && <span className="ml-auto size-1.5 rounded-full bg-[#72f5d1]" />}
              </div>
            ))}

            <div className="mt-5 rounded-xl border border-white/[0.07] bg-white/[0.02] p-2.5">
              <div className="mb-2 flex items-center gap-1.5 text-[9px] text-slate-400">
                <ShieldCheck size={10} className="text-[#72f5d1]" /> Sandbox
              </div>
              <div className="h-1 overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#72f5d1] to-[#8ab4ff] transition-all duration-1000"
                  style={{ width: `${62 + (tick % 12)}%` }}
                />
              </div>
              <div className="mt-2 grid grid-cols-2 gap-1 text-[8px] text-slate-600">
                <span>CPU · 0.4</span>
                <span>RAM · 512M</span>
              </div>
            </div>

            <div className="mt-3 flex items-center gap-1.5 rounded-lg border border-white/[0.06] px-2 py-1.5 text-[9px] text-slate-500">
              <GitBranch size={10} className="text-[#72f5d1]" /> main · synced
            </div>
          </div>

          {/* main */}
          <div className="min-w-0 p-3 sm:p-4">
            <div className="mb-3 flex items-center justify-between gap-3">
              <div className="flex rounded-lg border border-white/[0.07] bg-black/30 p-0.5">
                {tabs.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => {
                      if (item === "Terminal" && tab !== item) setLines(0);
                      setTab(item);
                    }}
                    className={`rounded-md px-2.5 py-1 text-[10px] font-medium transition ${
                      tab === item ? "bg-white/[0.08] text-white shadow-sm" : "text-slate-500 hover:text-slate-300"
                    }`}
                  >
                    {item}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2 text-[9px] text-slate-500">
                <RefreshCw size={11} className="animate-spin-slow" />
                <span className="hidden sm:inline">synced just now</span>
              </div>
            </div>

            <div className="relative h-[292px] overflow-hidden rounded-xl border border-white/[0.07] bg-[#060a0f] sm:h-[318px]">
              {tab === "Preview" && <PreviewPane />}

              {tab === "Terminal" && (
                <div className="thin-scroll h-full overflow-y-auto p-3.5 font-mono text-[10px] leading-[1.9] sm:text-[11px]">
                  {terminal.slice(0, lines).map((line, index) => (
                    <div key={index} className="animate-rise flex gap-2 whitespace-pre-wrap">
                      {line.prompt && <span className="shrink-0 text-[#72f5d1]">{line.prompt}</span>}
                      {line.prefix && (
                        <span className={`shrink-0 ${line.tone === "accent" ? "text-white" : "text-[#72f5d1]"}`}>
                          {line.prefix}
                        </span>
                      )}
                      <span
                        className={
                          line.tone === "cmd"
                            ? "text-slate-200"
                            : line.tone === "dim"
                              ? "text-slate-600"
                              : line.tone === "accent"
                                ? "text-[#8ab4ff]"
                                : "text-slate-400"
                        }
                      >
                        {line.text}
                      </span>
                    </div>
                  ))}
                  {lines < terminal.length && (
                    <span className="animate-caret inline-block h-3 w-1.5 translate-y-0.5 bg-[#72f5d1]" />
                  )}
                </div>
              )}

              {tab === "Changes" && (
                <div className="h-full overflow-y-auto">
                  <div className="flex items-center justify-between border-b border-white/[0.06] px-3 py-2 text-[10px]">
                    <span className="text-slate-400">Round-trip check passed</span>
                    <span className="rounded-full bg-[#72f5d1]/10 px-2 py-0.5 text-[9px] text-[#72f5d1]">
                      0 conflicts
                    </span>
                  </div>
                  <div className="divide-y divide-white/[0.03] font-mono text-[10px]">
                    {diff.map((row, index) => (
                      <div
                        key={index}
                        className={`flex gap-2 px-3 py-1.5 ${
                          row.tone === "add" ? "bg-[#72f5d1]/[0.045]" : row.tone === "del" ? "bg-rose-500/[0.05]" : ""
                        }`}
                      >
                        <span
                          className={
                            row.tone === "add" ? "text-[#72f5d1]" : row.tone === "del" ? "text-rose-400" : "text-slate-600"
                          }
                        >
                          {row.sign}
                        </span>
                        <span className={row.tone === "ctx" ? "text-slate-600" : "text-slate-400"}>{row.text}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* floating badges */}
      <div className="animate-float absolute -bottom-6 -left-4 hidden items-center gap-2.5 rounded-xl border border-white/10 bg-[#0b141b]/95 px-3 py-2.5 shadow-2xl backdrop-blur lg:flex">
        <span className="grid size-7 place-items-center rounded-lg bg-[#72f5d1]/12 text-[#72f5d1]">
          <TerminalSquare size={13} />
        </span>
        <span>
          <span className="block text-[10px] font-semibold text-white">Dev server ready</span>
          <span className="block font-mono text-[9px] text-slate-500">1.2s · port 3000</span>
        </span>
      </div>

      <div
        className="animate-float absolute -right-4 -top-5 hidden items-center gap-2.5 rounded-xl border border-white/10 bg-[#0b141b]/95 px-3 py-2.5 shadow-2xl backdrop-blur lg:flex"
        style={{ animationDelay: "1.4s" }}
      >
        <span className="grid size-7 place-items-center rounded-lg bg-blue-400/12 text-[#8ab4ff]">
          <GitBranch size={13} />
        </span>
        <span>
          <span className="block text-[10px] font-semibold text-white">Upstream synced</span>
          <span className="block text-[9px] text-slate-500">Local edits protected</span>
        </span>
      </div>
    </div>
  );
}

function PreviewPane() {
  return (
    <div className="relative h-full overflow-hidden">
      <div className="absolute -left-16 -top-24 size-64 rounded-full bg-[#72f5d1]/15 blur-[70px]" />
      <div className="absolute -bottom-24 -right-10 size-64 rounded-full bg-[#8ab4ff]/15 blur-[70px]" />

      <div className="relative flex h-full flex-col">
        <div className="flex items-center justify-between border-b border-white/[0.05] px-3.5 py-2">
          <span className="flex items-center gap-1.5 text-[9px] font-semibold tracking-tight text-white">
            <span className="grid size-4 place-items-center rounded bg-[#72f5d1] text-[8px] font-black text-[#04100d]">
              S
            </span>
            starter
          </span>
          <div className="flex items-center gap-2.5 text-[8px] text-slate-500">
            <span>Docs</span>
            <span>Blog</span>
            <span className="rounded bg-white/10 px-1.5 py-0.5 text-white">Sign up</span>
          </div>
        </div>

        <div className="flex flex-1 flex-col items-center justify-center px-5 text-center">
          <span className="inline-flex items-center gap-1 rounded-full border border-[#72f5d1]/25 bg-[#72f5d1]/[0.07] px-2 py-0.5 text-[8px] font-medium text-[#72f5d1]">
            <Sparkles size={8} /> v2 is live
          </span>
          <p className="mt-3 max-w-[250px] text-[20px] font-semibold leading-tight tracking-tight text-white sm:text-[24px]">
            Build something
            <span className="block text-gradient">remarkable.</span>
          </p>
          <p className="mt-2 max-w-[220px] text-[9px] leading-relaxed text-slate-500">
            A real browser preview, served straight from your repository.
          </p>
          <div className="mt-3 flex items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-md bg-[#72f5d1] px-2.5 py-1.5 text-[8px] font-bold text-[#04100d]">
              <Play size={8} /> Explore preview
            </span>
            <span className="rounded-md border border-white/10 px-2.5 py-1.5 text-[8px] text-slate-400">Docs</span>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-1.5 border-t border-white/[0.05] p-2.5">
          {["Fast refresh", "Typed routes", "Zero config"].map((label) => (
            <div key={label} className="rounded-md border border-white/[0.06] bg-white/[0.02] px-1.5 py-1.5 text-center">
              <span className="block text-[7px] text-slate-500">{label}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
