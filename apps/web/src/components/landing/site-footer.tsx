import Link from "next/link";
import { Github } from "lucide-react";

const groups = [
  {
    title: "Product",
    links: [
      { label: "Features", href: "/#features" },
      { label: "How it works", href: "/#how-it-works" },
      { label: "Security", href: "/#security" },
      { label: "FAQ", href: "/#faq" },
    ],
  },
  {
    title: "Workspace",
    links: [
      { label: "Create account", href: "/signup" },
      { label: "Sign in", href: "/login" },
      { label: "Dashboard", href: "/dashboard" },
      { label: "Help center", href: "/help" },
    ],
  },
  {
    title: "Developers",
    links: [
      { label: "Source code", href: "https://github.com/Fiandriananaprime/Repo_preview" },
      { label: "Report an issue", href: "https://github.com/Fiandriananaprime/Repo_preview/issues" },
      { label: "Apache-2.0 license", href: "https://github.com/Fiandriananaprime/Repo_preview/blob/main/LICENSE" },
    ],
  },
  {
    title: "Legal",
    links: [
      { label: "Privacy policy", href: "/privacy" },
      { label: "Terms of service", href: "/terms" },
      { label: "Data deletion", href: "/data-deletion" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="border-t border-white/[0.06] bg-[#05080c]">
      <div className="mx-auto max-w-7xl px-5 py-12 sm:px-8">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.4fr_repeat(4,0.75fr)]">
          <div>
            <Link href="/" className="flex items-center gap-2.5">
              <img src="/logo.svg" alt="" width="30" height="30" className="rounded-[9px] ring-1 ring-white/10" />
              <span className="text-[15px] font-semibold tracking-tight text-white">
                repo<span className="text-[#72f5d1]">preview</span>
              </span>
            </Link>
            <p className="mt-4 max-w-xs text-[12px] leading-6 text-slate-500">
              Explore any repository. Run it in the cloud. Built in the open under the Apache-2.0 license.
            </p>
            <div className="mt-5 flex items-center gap-2">
              <a
                href="https://github.com/Fiandriananaprime/Repo_preview"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-lg border border-white/[0.08] px-3 py-2 text-[11px] text-slate-400 transition hover:border-white/20 hover:text-white"
              >
                <Github size={13} /> GitHub
              </a>
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] px-3 py-2 text-[11px] text-slate-500">
                <span className="size-1.5 rounded-full bg-[#72f5d1]" /> Beta
              </span>
            </div>
          </div>

          {groups.map((group) => (
            <div key={group.title}>
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-600">{group.title}</p>
              <ul className="mt-4 space-y-2.5">
                {group.links.map((link) => (
                  <li key={link.label}>
                    <Link
                      href={link.href}
                      className="text-[12px] text-slate-400 transition hover:text-white"
                      {...(link.href.startsWith("http") ? { target: "_blank", rel: "noreferrer" } : {})}
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-10 flex flex-col gap-3 border-t border-white/[0.06] pt-6 text-[11px] text-slate-600 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} Repo Preview. All rights reserved.</p>
          <p className="flex items-center gap-4">
            <Link href="/help" className="hover:text-slate-300">
              Support
            </Link>
            <Link href="/privacy" className="hover:text-slate-300">
              Privacy
            </Link>
            <Link href="/terms" className="hover:text-slate-300">
              Terms
            </Link>
            <span>Made for developers</span>
          </p>
        </div>
      </div>
    </footer>
  );
}
