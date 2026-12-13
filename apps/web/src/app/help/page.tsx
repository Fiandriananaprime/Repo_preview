import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight, BookOpen, Bug, Github, LifeBuoy, ShieldCheck } from "lucide-react";

export const metadata: Metadata = {
  title: "Help & support",
  description: "Get help with Repo Preview, report a bug, or browse the source repository.",
  alternates: { canonical: "/help" },
};

const repo = "https://github.com/Fiandriananaprime/Repo_preview";

export default function HelpPage() {
  return (
    <main className="min-h-screen px-5 py-10 sm:px-8">
      <div className="mx-auto max-w-4xl">
        <Link href="/" className="inline-flex items-center gap-2 text-xs text-slate-400 hover:text-white"><ArrowLeft size={14}/> Back to Repo Preview</Link>
        <div className="mt-12 flex items-center gap-3"><img src="/logo.svg" alt="Repo Preview" width="48" height="48"/><div><p className="text-[10px] font-semibold uppercase tracking-[.18em] text-[#72f5d1]">Support center</p><h1 className="mt-1 text-3xl font-semibold tracking-tight text-white">How can we help?</h1></div></div>
        <p className="mt-4 max-w-2xl text-sm leading-7 text-slate-400">Find project information, report an issue, or inspect the source code. Repo Preview is under active development. Public GitHub import, isolated Node.js previews, preview stop/delete, safe upstream sync, a request/response terminal, and a text file editor are implemented. Private repositories, terminal streaming, screenshot capture, and production deployment are not implemented yet.</p>
        <div className="mt-9 grid gap-4 sm:grid-cols-2">
          <a href={repo + "/issues"} target="_blank" rel="noreferrer" className="rounded-xl border border-white/10 bg-white/[0.025] p-5 transition hover:border-[#72f5d1]/30 hover:bg-white/[0.04]"><Bug className="text-[#72f5d1]" size={20}/><h2 className="mt-4 text-sm font-semibold text-white">Report a problem</h2><p className="mt-2 text-xs leading-6 text-slate-400">Open a GitHub issue with steps to reproduce, expected behavior, and screenshots if relevant.</p><span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#72f5d1]">GitHub issues <ArrowUpRight size={13}/></span></a>
          <a href={repo} target="_blank" rel="noreferrer" className="rounded-xl border border-white/10 bg-white/[0.025] p-5 transition hover:border-[#72f5d1]/30 hover:bg-white/[0.04]"><Github className="text-[#72f5d1]" size={20}/><h2 className="mt-4 text-sm font-semibold text-white">Source repository</h2><p className="mt-2 text-xs leading-6 text-slate-400">Browse the original repository, review changes, and follow development progress.</p><span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#72f5d1]">View repository <ArrowUpRight size={13}/></span></a>
          <a href={repo + "/blob/main/README.md"} target="_blank" rel="noreferrer" className="rounded-xl border border-white/10 bg-white/[0.025] p-5 transition hover:border-[#72f5d1]/30 hover:bg-white/[0.04]"><BookOpen className="text-[#72f5d1]" size={20}/><h2 className="mt-4 text-sm font-semibold text-white">Documentation</h2><p className="mt-2 text-xs leading-6 text-slate-400">Read setup instructions, architecture, contribution rules, testing strategy, and troubleshooting.</p><span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#72f5d1]">Read README <ArrowUpRight size={13}/></span></a>
          <a href={repo + "/blob/main/docs/testing.md"} target="_blank" rel="noreferrer" className="rounded-xl border border-white/10 bg-white/[0.025] p-5 transition hover:border-[#72f5d1]/30 hover:bg-white/[0.04]"><BookOpen className="text-[#72f5d1]" size={20}/><h2 className="mt-4 text-sm font-semibold text-white">Testing guide</h2><p className="mt-2 text-xs leading-6 text-slate-400">Understand unit and integration tests, CI checks, and the current end-to-end testing status.</p><span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#72f5d1]">Testing strategy <ArrowUpRight size={13}/></span></a>
          <a href={repo + "/blob/main/LICENSE"} target="_blank" rel="noreferrer" className="rounded-xl border border-white/10 bg-white/[0.025] p-5 transition hover:border-[#72f5d1]/30 hover:bg-white/[0.04]"><ShieldCheck className="text-[#72f5d1]" size={20}/><h2 className="mt-4 text-sm font-semibold text-white">License</h2><p className="mt-2 text-xs leading-6 text-slate-400">Repo Preview source code is distributed under the Apache License 2.0.</p><span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#72f5d1]">Apache 2.0 <ArrowUpRight size={13}/></span></a>
        </div>
        <section className="mt-12 border-t border-white/[0.08] pt-8"><div className="flex items-center gap-2"><LifeBuoy size={17} className="text-[#72f5d1]"/><h2 className="text-base font-semibold text-white">Frequently asked questions</h2></div>
          <div className="mt-5 space-y-4">
            <article><h3 className="text-sm font-medium text-slate-200">Can I preview any GitHub repository?</h3><p className="mt-1 text-xs leading-6 text-slate-400">Public GitHub repositories with a Node.js package.json and a dev or start script can be imported into an isolated sandbox. The current runtime uses npm and expects the preview server on port 3000. Terminal commands run inside the sandbox with a 30-second limit. The file editor supports text files up to 200 KB.</p></article>
            <article><h3 className="text-sm font-medium text-slate-200">Are private repositories supported?</h3><p className="mt-1 text-xs leading-6 text-slate-400">Not yet. Private repositories require a GitHub App installation flow and repository-scoped credentials, which are not configured.</p></article>
            <article><h3 className="text-sm font-medium text-slate-200">Where should I report a security issue?</h3><p className="mt-1 text-xs leading-6 text-slate-400">Do not publish exploitable vulnerabilities in a public issue. Use GitHub&apos;s private vulnerability reporting for this repository if enabled.</p></article>
          </div>
        </section>
        <footer className="mt-12 border-t border-white/[0.08] pt-5 text-xs text-slate-600">Repo Preview · Open source · Apache-2.0</footer>
      </div>
    </main>
  );
}
