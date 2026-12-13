import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  Bug,
  Check,
  ChevronDown,
  Clock3,
  Github,
  LifeBuoy,
  ShieldCheck,
} from "lucide-react";

export const metadata: Metadata = {
  title: "Help & support",
  description: "Get help with Repo Preview, check feature status, report a bug, or browse the source repository.",
  alternates: { canonical: "/help" },
};

const repo = "https://github.com/Fiandriananaprime/Repo_preview";

const cards = [
  {
    href: repo + "/issues",
    icon: Bug,
    title: "Report a problem",
    text: "Open a GitHub issue with steps to reproduce, expected behavior, and a screenshot if useful.",
    cta: "GitHub issues",
  },
  {
    href: repo,
    icon: Github,
    title: "Source repository",
    text: "Browse the code, review changes, and follow development progress in the open.",
    cta: "View repository",
  },
  {
    href: repo + "/blob/main/README.md",
    icon: BookOpen,
    title: "Documentation",
    text: "Read local setup instructions, architecture notes, and the security boundary.",
    cta: "Read README",
  },
  {
    href: repo + "/blob/main/LICENSE",
    icon: ShieldCheck,
    title: "License",
    text: "Repo Preview source code is distributed under the Apache License 2.0.",
    cta: "Apache 2.0",
  },
];

const status = [
  { label: "Account and sign in", state: "Available", tone: "ok" },
  { label: "Workspace and project console", state: "Available", tone: "ok" },
  { label: "Public GitHub imports", state: "Available", tone: "ok" },
  { label: "Private GitHub imports", state: "Available after GitHub App setup", tone: "wait" },
  { label: "Isolated previews and runtime detection", state: "Available", tone: "ok" },
  { label: "Branch and pull request previews", state: "Available", tone: "ok" },
  { label: "Interactive PTY terminal and logs", state: "Available", tone: "ok" },
  { label: "Screenshots and file editor", state: "Available", tone: "ok" },
  { label: "Encrypted environment variables", state: "Available after migration and key setup", tone: "wait" },
  { label: "Vercel deployment handoff", state: "Available", tone: "ok" },
  { label: "Scheduled Sandbox cleanup", state: "Available after cron setup", tone: "wait" },
];

const faq = [
  {
    q: "Can I preview any GitHub repository?",
    a: "Repo Preview supports Node.js package.json projects with a dev, preview or start script, plus Python FastAPI, Flask, Django, standalone scripts and static HTML projects. It detects common ports and npm, pnpm, Yarn, Bun or pip dependencies.",
  },
  {
    q: "Are private repositories supported?",
    a: "Yes, after creating and installing the Repo Preview GitHub App. The app needs Contents read and Metadata read permissions. Installation tokens are issued on demand and are not saved in the project database.",
  },
  {
    q: "How are environment variables protected?",
    a: "Values are encrypted using AES-256-GCM before they are stored in Supabase. The browser can list variable names but cannot read existing values. Configure ENV_ENCRYPTION_KEY before using this feature.",
  },
  {
    q: "Do screenshots and logs persist forever?",
    a: "Screenshots and preview logs are kept in the project Sandbox. They are removed when that Sandbox is deleted or expires. Git checkpoints are also stored in the Sandbox, so keep a remote Git backup for important work.",
  },
  {
    q: "Can I deploy a project to production?",
    a: "The Deploy with Vercel action opens Vercel's prefilled Git import flow for the repository. It deploys the remote Git source after you connect/configure it in Vercel; unsynced Sandbox file changes are not included.",
  },
  {
    q: "What is not implemented yet?",
    a: "Dedicated Go, Rust, Java and PHP runtime adapters, off-site backup for Sandbox snapshots, full live-Sandbox CI, and automatic deployment of uncommitted Sandbox changes. GitHub App, encryption, Sandbox and Vercel deployment flows still need their account credentials and project configuration.",
  },
];

export default function HelpPage() {
  return (
    <main className="relative min-h-screen overflow-hidden">
      <div className="grid-backdrop pointer-events-none absolute inset-0" aria-hidden />
      <div
        className="pointer-events-none absolute -left-40 top-0 size-[420px] rounded-full bg-[#72f5d1]/[0.07] blur-[130px]"
        aria-hidden
      />

      <div className="relative mx-auto max-w-5xl px-5 py-7 sm:px-8 sm:py-9">
        <header className="flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5">
            <img src="/logo.svg" alt="" width="30" height="30" className="rounded-[9px] ring-1 ring-white/10" />
            <span className="text-[14px] font-semibold tracking-tight text-white">
              repo<span className="text-[#72f5d1]">preview</span>
            </span>
          </Link>
          <div className="flex items-center gap-2">
            <Link
              href="/login"
              className="rounded-lg px-3 py-2 text-[12px] text-slate-300 transition hover:text-white"
            >
              Log in
            </Link>
            <Link
              href="/signup"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#72f5d1] px-3.5 text-[12px] font-semibold text-[#04100d] transition hover:bg-[#9af9df]"
            >
              Start free <ArrowUpRight size={13} />
            </Link>
          </div>
        </header>

        <Link
          href="/"
          className="mt-10 inline-flex items-center gap-2 text-[12px] text-slate-400 transition hover:text-white"
        >
          <ArrowLeft size={14} /> Back to Repo Preview
        </Link>

        <div className="mt-6 max-w-2xl">
          <span className="inline-flex items-center gap-2 rounded-full border border-[#72f5d1]/20 bg-[#72f5d1]/[0.05] px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#72f5d1]">
            <LifeBuoy size={11} /> Support center
          </span>
          <h1 className="mt-4 text-3xl font-semibold tracking-[-0.04em] text-white sm:text-[42px] sm:leading-[1.08]">
            How can we help?
          </h1>
          <p className="mt-4 text-[13.5px] leading-7 text-slate-400">
            GitHub imports, isolated Node.js and Python previews, branch/PR previews, preview stop/delete, safe fast-forward upstream
            sync, sandbox commands, and text file editing are available. Check what is available today, report an
            issue, or read the source code.
          </p>
        </div>

        <div className="mt-9 grid gap-2.5 sm:grid-cols-2">
          {cards.map((card) => (
            <a
              key={card.title}
              href={card.href}
              target="_blank"
              rel="noreferrer"
              className="surface-card group p-5"
            >
              <card.icon className="text-[#72f5d1]" size={19} />
              <h2 className="mt-4 text-[13.5px] font-semibold text-white">{card.title}</h2>
              <p className="mt-2 text-[12px] leading-6 text-slate-400">{card.text}</p>
              <span className="mt-4 inline-flex items-center gap-1 text-[11.5px] font-medium text-[#72f5d1]">
                {card.cta}
                <ArrowUpRight size={12} className="transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
              </span>
            </a>
          ))}
        </div>

        <section className="mt-12 rounded-2xl border border-white/[0.08] bg-white/[0.015] p-5 sm:p-6">
          <div className="flex items-center gap-2">
            <Clock3 size={16} className="text-[#72f5d1]" />
            <h2 className="text-[14px] font-semibold text-white">Current status</h2>
            <span className="ml-auto rounded-full border border-white/[0.08] px-2 py-0.5 text-[10px] text-slate-500">
              Beta
            </span>
          </div>
          <ul className="mt-4 divide-y divide-white/[0.06]">
            {status.map((item) => (
              <li key={item.label} className="flex items-center justify-between gap-3 py-2.5">
                <span className="text-[12.5px] text-slate-300">{item.label}</span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium ${
                    item.tone === "ok"
                      ? "bg-[#72f5d1]/10 text-[#72f5d1]"
                      : "bg-amber-300/10 text-amber-200/80"
                  }`}
                >
                  {item.tone === "ok" && <Check size={9} />}
                  {item.state}
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section className="mt-12">
          <h2 className="text-[18px] font-semibold tracking-tight text-white">Frequently asked questions</h2>
          <div className="mt-4 divide-y divide-white/[0.07] overflow-hidden rounded-2xl border border-white/[0.08] bg-white/[0.015]">
            {faq.map((item) => (
              <details key={item.q} className="group">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 text-[12.5px] font-medium text-slate-200 transition hover:bg-white/[0.02] [&::-webkit-details-marker]:hidden">
                  {item.q}
                  <ChevronDown
                    size={14}
                    className="shrink-0 text-slate-500 transition group-open:rotate-180"
                  />
                </summary>
                <p className="px-5 pb-4 text-[12px] leading-6 text-slate-400">{item.a}</p>
              </details>
            ))}
          </div>
        </section>

        <footer className="mt-12 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.07] pt-5 text-[11px] text-slate-600">
          <span>Repo Preview · Open source · Apache-2.0</span>
          <span className="flex gap-4">
            <Link href="/" className="hover:text-slate-300">
              Home
            </Link>
            <a href={repo} target="_blank" rel="noreferrer" className="hover:text-slate-300">
              Source
            </a>
          </span>
        </footer>
      </div>
    </main>
  );
}
