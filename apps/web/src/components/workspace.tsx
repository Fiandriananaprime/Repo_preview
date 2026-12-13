"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  ArrowUpRight,
  Box,
  Check,
  Clock3,
  Code2,
  Github,
  GitBranch,
  LoaderCircle,
  LogOut,
  Menu,
  Plus,
  Search,
  Settings2,
  ShieldCheck,
  Sparkles,
  TerminalSquare,
  TriangleAlert,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { parseRepoUrl, type RepoRef } from "@/lib/github";

const steps = ["Repository found", "Manifest and lockfile read", "Runtime and port planned"];

const guides = [
  { icon: ShieldCheck, title: "Isolated execution", desc: "Untrusted project code runs outside the application server." },
  { icon: GitBranch, title: "Safe upstream sync", desc: "Local edits are checked before any upstream update." },
  { icon: TerminalSquare, title: "Live preview", desc: "A temporary URL opens your project in the browser." },
];

export function Workspace({ userName }: { userName: string }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [repoUrl, setRepoUrl] = useState("");
  const [error, setError] = useState("");
  const [phase, setPhase] = useState<"idle" | "checking" | "ready">("idle");
  const [step, setStep] = useState(0);
  const [repo, setRepo] = useState<RepoRef | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const initial = userName.slice(0, 1).toUpperCase();

  useEffect(() => {
    if (phase !== "checking") return;
    if (step >= steps.length) {
      const done = setTimeout(() => setPhase("ready"), 400);
      return () => clearTimeout(done);
    }
    const next = setTimeout(() => setStep((value) => value + 1), 520);
    return () => clearTimeout(next);
  }, [phase, step]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setShowImport(false);
        setSidebarOpen(false);
      }
      const target = event.target as HTMLElement | null;
      const typing = target && ["INPUT", "TEXTAREA"].includes(target.tagName);
      if (event.key === "/" && !typing) {
        event.preventDefault();
        searchRef.current?.focus();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  async function signOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    location.assign("/");
  }

  function openImport() {
    setShowImport(true);
    setSidebarOpen(false);
    if (phase === "ready") {
      setPhase("idle");
      setStep(0);
    }
  }

  function inspect(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = parseRepoUrl(repoUrl);
    if (!parsed) {
      setError("Use a GitHub link like https://github.com/owner/repository.");
      return;
    }
    setError("");
    setRepo(parsed);
    setStep(0);
    setPhase("checking");
  }

  return (
    <main className="min-h-screen bg-[#05080c]">
      {/* mobile top bar */}
      <div className="sticky top-0 z-30 flex items-center justify-between border-b border-white/[0.07] bg-[#05080c]/85 px-4 py-3 backdrop-blur-xl lg:hidden">
        <a href="/" className="flex items-center gap-2">
          <img src="/logo.svg" alt="" width="26" height="26" className="rounded-lg" />
          <span className="text-[13px] font-semibold text-white">
            repo<span className="text-[#72f5d1]">preview</span>
          </span>
        </a>
        <div className="flex items-center gap-2">
          <button
            onClick={openImport}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#72f5d1] px-3 text-[11px] font-semibold text-[#04100d]"
          >
            <Plus size={13} /> Import
          </button>
          <button
            onClick={() => setSidebarOpen(true)}
            aria-label="Open navigation"
            className="grid size-8 place-items-center rounded-lg border border-white/[0.08] text-slate-300"
          >
            <Menu size={15} />
          </button>
        </div>
      </div>

      {/* sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-[256px] flex-col border-r border-white/[0.07] bg-[#070b11]/95 px-4 py-5 backdrop-blur-xl transition-transform duration-300 lg:translate-x-0 lg:bg-[#070b11]/70 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between">
          <a href="/" className="flex items-center gap-2.5 px-1">
            <img src="/logo.svg" alt="" width="30" height="30" className="rounded-[9px] ring-1 ring-white/10" />
            <span className="text-[14px] font-semibold text-white">
              repo<span className="text-[#72f5d1]">preview</span>
            </span>
            <span className="rounded-full border border-white/10 px-1.5 py-0.5 text-[9px] font-medium text-slate-500">
              Beta
            </span>
          </a>
          <button
            onClick={() => setSidebarOpen(false)}
            aria-label="Close navigation"
            className="grid size-7 place-items-center rounded-lg text-slate-500 hover:bg-white/5 lg:hidden"
          >
            <X size={14} />
          </button>
        </div>

        <button
          onClick={openImport}
          className="mt-6 inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-[#72f5d1]/25 bg-[#72f5d1]/[0.07] text-[11.5px] font-semibold text-[#72f5d1] transition hover:bg-[#72f5d1]/[0.12]"
        >
          <Plus size={14} /> New project
        </button>

        <p className="mb-2 mt-7 px-2 text-[9px] font-semibold uppercase tracking-[0.18em] text-slate-600">Workspace</p>
        <nav className="space-y-0.5">
          <a
            href="#projects"
            className="flex items-center gap-2.5 rounded-lg bg-white/[0.06] px-2.5 py-2 text-[12.5px] text-white"
          >
            <Box size={15} className="text-[#72f5d1]" /> Projects
            <span className="ml-auto rounded-full bg-white/[0.06] px-1.5 text-[10px] text-slate-400">0</span>
          </a>
          <a
            href="#projects"
            className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[12.5px] text-slate-400 transition hover:bg-white/[0.04] hover:text-slate-200"
          >
            <Clock3 size={15} /> Recent
          </a>
          <a
            href="#guides"
            className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[12.5px] text-slate-400 transition hover:bg-white/[0.04] hover:text-slate-200"
          >
            <Code2 size={15} /> Platform
          </a>
        </nav>

        <p className="mb-2 mt-7 px-2 text-[9px] font-semibold uppercase tracking-[0.18em] text-slate-600">Manage</p>
        <nav className="space-y-0.5">
          <a
            href="https://github.com/Fiandriananaprime/Repo_preview"
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[12.5px] text-slate-400 transition hover:bg-white/[0.04] hover:text-slate-200"
          >
            <Github size={15} /> GitHub account
          </a>
          <a
            href="/help"
            className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[12.5px] text-slate-400 transition hover:bg-white/[0.04] hover:text-slate-200"
          >
            <Settings2 size={15} /> Settings
          </a>
        </nav>

        <div className="mt-auto space-y-3">
          <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-3">
            <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-medium text-slate-300">
              <ShieldCheck size={13} className="text-[#72f5d1]" /> Isolated by design
            </div>
            <p className="text-[10.5px] leading-relaxed text-slate-500">
              Every repository runs in its own disposable cloud environment.
            </p>
          </div>
          <div className="flex items-center gap-2.5 border-t border-white/[0.07] pt-3">
            <div className="grid size-8 shrink-0 place-items-center rounded-full bg-[#72f5d1] text-[11px] font-bold text-[#04100d]">
              {initial}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[11.5px] font-medium text-slate-200">{userName}</p>
              <p className="text-[10px] text-slate-500">Signed in</p>
            </div>
            <button
              aria-label="Sign out"
              onClick={signOut}
              className="rounded-md p-1.5 text-slate-500 transition hover:bg-white/5 hover:text-white"
            >
              <LogOut size={14} />
            </button>
          </div>
        </div>
      </aside>

      {sidebarOpen && (
        <button
          aria-label="Close navigation"
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-30 bg-black/60 backdrop-blur-sm lg:hidden"
        />
      )}

      <section className="mx-auto max-w-[1440px] px-5 pb-16 pt-6 sm:px-8 lg:ml-[256px] lg:px-10 lg:pt-9">
        <header className="hidden items-center justify-between lg:flex">
          <div className="flex items-center gap-2 text-[11.5px] text-slate-500">
            Workspace <span className="text-slate-700">/</span> <span className="text-slate-300">Projects</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search size={13} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500" />
              <input
                ref={searchRef}
                placeholder="Search projects"
                className="h-8 w-[210px] rounded-lg border border-white/[0.08] bg-white/[0.02] pl-8 pr-8 text-[11.5px] text-white outline-none placeholder:text-slate-600 focus:border-[#72f5d1]/40"
              />
              <kbd className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 rounded border border-white/[0.08] px-1 font-mono text-[9px] text-slate-600">
                /
              </kbd>
            </div>
            <a
              href="https://github.com/Fiandriananaprime/Repo_preview"
              target="_blank"
              rel="noreferrer"
              className="flex h-8 items-center gap-1.5 rounded-lg border border-white/[0.09] px-2.5 text-[11.5px] text-slate-300 transition hover:bg-white/[0.04]"
            >
              <Github size={13} /> Connect GitHub
            </a>
          </div>
        </header>

        <div className="mt-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end lg:mt-12">
          <div>
            <div className="mb-2.5 inline-flex items-center gap-1.5 rounded-full border border-[#72f5d1]/20 bg-[#72f5d1]/[0.05] px-2.5 py-1 text-[9px] font-semibold uppercase tracking-[0.14em] text-[#72f5d1]">
              <Sparkles size={10} /> Your cloud dev space
            </div>
            <h1 className="text-[28px] font-semibold tracking-[-0.035em] text-white sm:text-[34px]">
              Projects<span className="text-slate-600">.</span>
            </h1>
            <p className="mt-1.5 max-w-lg text-[12.5px] leading-relaxed text-slate-400">
              Bring any GitHub repository to life. Import it, run it, and explore a live preview in an isolated workspace.
            </p>
          </div>
          <button
            onClick={openImport}
            className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#72f5d1] px-4 text-[12px] font-semibold text-[#04100d] transition hover:bg-[#9af9df]"
          >
            <Plus size={15} /> Import repository
          </button>
        </div>

        <div className="mt-7 grid gap-2.5 sm:grid-cols-3">
          {[
            { label: "Saved projects", value: "0", icon: Box, note: "Ready when you are" },
            { label: "Active previews", value: "0", icon: TerminalSquare, note: "No running sessions" },
            { label: "GitHub sync", value: "Standby", icon: GitBranch, note: "Connect an account to begin" },
          ].map((item) => (
            <div
              key={item.label}
              className="rounded-xl border border-white/[0.07] bg-[#0a1017]/70 p-4 transition hover:border-white/[0.12]"
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] text-slate-400">{item.label}</span>
                <item.icon size={14} className="text-slate-600" />
              </div>
              <div className="mt-2.5 text-[23px] font-semibold leading-none text-white">{item.value}</div>
              <p className="mt-1.5 text-[10.5px] text-slate-600">{item.note}</p>
            </div>
          ))}
        </div>

        <div id="projects" className="mt-9 scroll-mt-24">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-[13.5px] font-semibold text-slate-100">Your repositories</h2>
              <p className="mt-0.5 text-[11.5px] text-slate-500">Projects you import will appear here.</p>
            </div>
            <span className="rounded-full border border-white/[0.08] px-2.5 py-1 text-[10px] text-slate-500">
              0 projects
            </span>
          </div>

          <div className="mt-4 flex min-h-[300px] flex-col items-center justify-center rounded-2xl border border-dashed border-white/[0.12] bg-[radial-gradient(ellipse_at_50%_0%,rgba(114,245,209,.05),transparent_65%)] px-6 py-12 text-center">
            <div className="relative mb-5 grid size-[62px] place-items-center rounded-2xl border border-[#72f5d1]/20 bg-[#72f5d1]/[0.06] text-[#72f5d1]">
              <Github size={25} />
              <span className="absolute -right-1 -top-1 grid size-5 place-items-center rounded-full bg-[#72f5d1] text-[#04100d]">
                <Plus size={12} />
              </span>
            </div>
            <h3 className="text-[15px] font-semibold text-slate-100">Your workspace is empty</h3>
            <p className="mt-2 max-w-sm text-[12px] leading-relaxed text-slate-500">
              Start with a public GitHub repository. We inspect its setup, detect the package manager, and
              prepare an isolated preview.
            </p>
            <button
              onClick={openImport}
              className="mt-5 inline-flex items-center gap-1.5 rounded-lg border border-[#72f5d1]/25 bg-[#72f5d1]/[0.08] px-4 py-2.5 text-[11.5px] font-semibold text-[#72f5d1] transition hover:bg-[#72f5d1]/[0.14]"
            >
              <Plus size={14} /> Import your first project
            </button>
            <p className="mt-4 text-[10px] text-slate-600">
              Public repositories first · Private access comes with GitHub OAuth
            </p>
          </div>
        </div>

        <div id="guides" className="mt-7 grid scroll-mt-24 gap-2.5 md:grid-cols-3">
          {guides.map((item) => (
            <div
              key={item.title}
              className="flex gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] p-4 transition hover:border-white/[0.12]"
            >
              <item.icon size={16} className="mt-0.5 shrink-0 text-[#72f5d1]" />
              <div>
                <p className="text-[11.5px] font-medium text-slate-200">{item.title}</p>
                <p className="mt-1 text-[11px] leading-relaxed text-slate-500">{item.desc}</p>
              </div>
            </div>
          ))}
        </div>

        <footer className="mt-10 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-5 text-[10px] text-slate-600">
          <span>Repo Preview · Early access</span>
          <span className="flex gap-4">
            <a href="/help" className="hover:text-slate-300">
              Help
            </a>
            <a
              href="https://github.com/Fiandriananaprime/Repo_preview"
              target="_blank"
              rel="noreferrer"
              className="hover:text-slate-300"
            >
              Source
            </a>
            <a
              href="https://github.com/Fiandriananaprime/Repo_preview/blob/main/LICENSE"
              target="_blank"
              rel="noreferrer"
              className="hover:text-slate-300"
            >
              Apache-2.0
            </a>
          </span>
        </footer>
      </section>

      {showImport && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setShowImport(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="import-title"
            className="animate-rise w-full max-w-[480px] overflow-hidden rounded-2xl border border-white/10 bg-[#0b1219] shadow-2xl"
          >
            <div className="flex items-start justify-between border-b border-white/[0.06] p-5">
              <div className="flex gap-3">
                <div className="grid size-9 place-items-center rounded-xl bg-[#72f5d1]/10 text-[#72f5d1]">
                  <Github size={17} />
                </div>
                <div>
                  <h2 id="import-title" className="text-[15px] font-semibold text-white">
                    Import a repository
                  </h2>
                  <p className="mt-0.5 text-[11.5px] text-slate-400">Paste a public GitHub repository URL.</p>
                </div>
              </div>
              <button
                aria-label="Close"
                onClick={() => setShowImport(false)}
                className="rounded-lg p-1.5 text-slate-500 transition hover:bg-white/5 hover:text-white"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-5">
              {phase === "idle" && (
                <form onSubmit={inspect}>
                  <label htmlFor="repo-url" className="block text-[11.5px] font-medium text-slate-300">
                    Repository URL
                  </label>
                  <input
                    id="repo-url"
                    value={repoUrl}
                    onChange={(event) => {
                      setRepoUrl(event.target.value);
                      if (error) setError("");
                    }}
                    placeholder="https://github.com/owner/repository"
                    autoComplete="off"
                    spellCheck={false}
                    className={`mt-2 h-11 w-full rounded-lg border bg-[#070c12] px-3 font-mono text-[12px] text-white outline-none placeholder:text-slate-600 focus:ring-2 focus:ring-[#72f5d1]/10 ${
                      error ? "border-rose-400/40" : "border-white/10 focus:border-[#72f5d1]/50"
                    }`}
                  />
                  {error && (
                    <p className="mt-2 inline-flex items-center gap-1.5 text-[11.5px] text-rose-300">
                      <TriangleAlert size={12} /> {error}
                    </p>
                  )}
                  <div className="mt-3 flex items-start gap-2 text-[11px] leading-relaxed text-slate-500">
                    <Check size={13} className="mt-0.5 shrink-0 text-[#72f5d1]" />
                    We inspect the repository before running any code. No GitHub credentials are sent to the
                    preview environment.
                  </div>
                  <button
                    disabled={!repoUrl.trim()}
                    className="mt-5 flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#72f5d1] text-[12px] font-semibold text-[#04100d] transition hover:bg-[#9af9df] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Inspect repository <ArrowUpRight size={14} />
                  </button>
                </form>
              )}

              {(phase === "checking" || phase === "ready") && repo && (
                <div>
                  <div className="flex items-center gap-2.5 rounded-lg border border-white/[0.07] bg-white/[0.02] px-3 py-2.5">
                    <Github size={14} className="text-slate-400" />
                    <span className="min-w-0 truncate font-mono text-[11.5px] text-slate-200">
                      {repo.owner}
                      <span className="text-slate-600">/</span>
                      {repo.name}
                    </span>
                    <span className="ml-auto rounded-full border border-white/10 px-2 py-0.5 text-[9px] uppercase tracking-[0.1em] text-slate-500">
                      public
                    </span>
                  </div>

                  <ul className="mt-4 space-y-2.5">
                    {steps.map((label, index) => {
                      const done = phase === "ready" || step > index;
                      const active = phase === "checking" && step === index;
                      return (
                        <li key={label} className="flex items-center gap-2.5 text-[12px]">
                          <span
                            className={`grid size-4 place-items-center rounded-full border ${
                              done
                                ? "border-[#72f5d1]/40 bg-[#72f5d1]/15 text-[#72f5d1]"
                                : active
                                  ? "border-[#72f5d1]/40 text-[#72f5d1]"
                                  : "border-white/10 text-slate-700"
                            }`}
                          >
                            {done ? (
                              <Check size={10} />
                            ) : active ? (
                              <LoaderCircle size={9} className="animate-spin" />
                            ) : null}
                          </span>
                          <span className={done || active ? "text-slate-300" : "text-slate-600"}>{label}</span>
                        </li>
                      );
                    })}
                  </ul>

                  {phase === "ready" && (
                    <div className="animate-rise mt-4 rounded-lg border border-amber-300/15 bg-amber-300/[0.05] px-3.5 py-3">
                      <p className="text-[11.5px] leading-relaxed text-amber-100/80">
                        Repository inspection works. Sandbox launching is rolling out next, so import is not
                        enabled in this beta yet.
                      </p>
                      <div className="mt-2.5 flex items-center gap-3">
                        <button
                          onClick={() => {
                            setShowImport(false);
                            setPhase("idle");
                            setStep(0);
                            setRepoUrl("");
                          }}
                          className="rounded-lg border border-white/10 px-3 py-1.5 text-[11px] text-slate-300 transition hover:bg-white/5"
                        >
                          Close
                        </button>
                        <a href="/help" className="text-[11px] font-medium text-[#72f5d1] hover:underline">
                          See current status
                        </a>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
