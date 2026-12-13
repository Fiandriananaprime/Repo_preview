"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { ArrowUpRight, Github, Menu, X } from "lucide-react";

const links = [
  { href: "#features", label: "Features" },
  { href: "#how-it-works", label: "How it works" },
  { href: "#security", label: "Security" },
  { href: "#faq", label: "FAQ" },
];

export function SiteHeader({ account }: { account?: ReactNode }) {
  const [scrolled, setScrolled] = useState(false);
  const [progress, setProgress] = useState(0);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      const root = document.documentElement;
      const max = root.scrollHeight - root.clientHeight;
      setScrolled(root.scrollTop > 10);
      setProgress(max > 0 ? Math.min(1, root.scrollTop / max) : 0);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition-all duration-300 ${
        scrolled ? "border-b border-white/[0.07] bg-[#05080c]/80 backdrop-blur-xl" : "border-b border-transparent"
      }`}
    >
      <div className="mx-auto flex h-[68px] max-w-7xl items-center justify-between gap-4 px-5 sm:px-8">
        <Link href="/" className="group flex items-center gap-2.5" aria-label="Repo Preview home">
          <img
            src="/logo.svg"
            alt=""
            width="30"
            height="30"
            className="rounded-[9px] ring-1 ring-white/10 transition group-hover:ring-[#72f5d1]/40"
          />
          <span className="text-[15px] font-semibold tracking-tight text-white">
            repo<span className="text-[#72f5d1]">preview</span>
          </span>
          <span className="hidden rounded-full border border-white/10 bg-white/[0.03] px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.14em] text-slate-400 sm:inline">
            Beta
          </span>
        </Link>

        <nav className="hidden items-center gap-1 text-[13px] text-slate-400 lg:flex">
          {links.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="rounded-lg px-3 py-2 transition-colors hover:bg-white/[0.04] hover:text-white"
            >
              {link.label}
            </a>
          ))}
          <Link href="/help" className="rounded-lg px-3 py-2 transition-colors hover:bg-white/[0.04] hover:text-white">
            Help
          </Link>
        </nav>

        <div className="flex items-center gap-1.5">
          {account ? (
            account
          ) : (
            <>
              <Link
                href="/login"
                className="hidden rounded-lg px-3 py-2 text-[13px] font-medium text-slate-300 transition hover:text-white sm:inline-flex"
              >
                Log in
              </Link>
              <a
                href="https://github.com/Fiandriananaprime/Repo_preview"
                target="_blank"
                rel="noreferrer"
                aria-label="GitHub repository"
                className="hidden size-9 items-center justify-center rounded-lg border border-white/[0.08] text-slate-400 transition hover:border-white/20 hover:text-white sm:inline-flex"
              >
                <Github size={15} />
              </a>
              <Link
                href="/signup"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#72f5d1] px-3.5 text-[13px] font-semibold text-[#04100d] transition hover:bg-[#9af9df] hover:shadow-[0_0_28px_-8px_rgba(114,245,209,.7)]"
              >
                Start free <ArrowUpRight size={14} />
              </Link>
            </>
          )}
          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            aria-expanded={open}
            aria-label={open ? "Close menu" : "Open menu"}
            className="ml-1 grid size-9 place-items-center rounded-lg border border-white/[0.08] text-slate-300 lg:hidden"
          >
            {open ? <X size={16} /> : <Menu size={16} />}
          </button>
        </div>
      </div>

      <div className="h-px w-full origin-left bg-[#72f5d1]/40" style={{ transform: `scaleX(${progress})` }} aria-hidden />

      {open && (
        <div className="border-t border-white/[0.07] bg-[#05080c]/95 px-5 pb-6 pt-3 backdrop-blur-xl lg:hidden">
          <nav className="flex flex-col">
            {[...links, { href: "/help", label: "Help" }].map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setOpen(false)}
                className="border-b border-white/[0.06] py-3.5 text-sm text-slate-300 transition hover:text-white"
              >
                {link.label}
              </Link>
            ))}
            <Link
              href={account ? "/dashboard" : "/login"}
              onClick={() => setOpen(false)}
              className="mt-4 rounded-lg border border-white/10 py-3 text-center text-sm text-slate-200"
            >
              {account ? "My workspace" : "Log in"}
            </Link>
          </nav>
        </div>
      )}
    </header>
  );
}
