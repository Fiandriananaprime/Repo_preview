import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeft, ArrowUpRight } from "lucide-react";

/** Change this address if you want deletion and privacy requests sent elsewhere. */
export const contactEmail = "repopreview.support@gmail.com";

export const lastUpdated = "December 13, 2026";

export function LegalShell({
  title,
  intro,
  children,
}: {
  title: string;
  intro: string;
  children: ReactNode;
}) {
  return (
    <main className="relative min-h-screen overflow-hidden">
      <div className="grid-backdrop pointer-events-none absolute inset-0" aria-hidden />
      <div
        className="pointer-events-none absolute -left-40 top-0 size-[420px] rounded-full bg-[#72f5d1]/[0.07] blur-[130px]"
        aria-hidden
      />

      <div className="relative mx-auto max-w-3xl px-5 py-7 sm:px-8 sm:py-9">
        <header className="flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5">
            <img src="/logo.svg" alt="" width="30" height="30" className="rounded-[9px] ring-1 ring-white/10" />
            <span className="text-[14px] font-semibold tracking-tight text-white">
              repo<span className="text-[#72f5d1]">preview</span>
            </span>
          </Link>
          <Link
            href="/signup"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#72f5d1] px-3.5 text-[12px] font-semibold text-[#04100d] transition hover:bg-[#9af9df]"
          >
            Start free <ArrowUpRight size={13} />
          </Link>
        </header>

        <Link
          href="/"
          className="mt-10 inline-flex items-center gap-2 text-[12px] text-slate-400 transition hover:text-white"
        >
          <ArrowLeft size={14} /> Back to Repo Preview
        </Link>

        <h1 className="mt-6 text-3xl font-semibold tracking-[-0.04em] text-white sm:text-[38px] sm:leading-[1.1]">
          {title}
        </h1>
        <p className="mt-3 text-[12px] text-slate-500">Last updated: {lastUpdated}</p>
        <p className="mt-5 text-[13.5px] leading-7 text-slate-400">{intro}</p>

        <div className="mt-8 space-y-7 rounded-2xl border border-white/[0.08] bg-white/[0.015] p-5 sm:p-7">
          {children}
        </div>

        <footer className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.07] pt-5 text-[11px] text-slate-600">
          <span>Repo Preview · Open source · Apache-2.0</span>
          <span className="flex gap-4">
            <Link href="/privacy" className="hover:text-slate-300">
              Privacy
            </Link>
            <Link href="/terms" className="hover:text-slate-300">
              Terms
            </Link>
            <Link href="/help" className="hover:text-slate-300">
              Help
            </Link>
          </span>
        </footer>
      </div>
    </main>
  );
}

export function Section({ id, title, children }: { id?: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-24">
      <h2 className="text-[15px] font-semibold tracking-tight text-white">{title}</h2>
      <div className="mt-2.5 space-y-3 text-[12.5px] leading-6 text-slate-400">{children}</div>
    </section>
  );
}

export function Bullets({ items }: { items: string[] }) {
  return (
    <ul className="list-disc space-y-1.5 pl-5">
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}
