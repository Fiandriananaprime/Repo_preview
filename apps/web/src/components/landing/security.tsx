import { ArrowRight, Box, Globe, Lock, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { Reveal } from "./reveal";

const points = [
  {
    icon: Lock,
    title: "No app secrets in the sandbox",
    text: "Preview environments get no database keys, tokens or cookies from the web app.",
  },
  {
    icon: Box,
    title: "Disposable by default",
    text: "Each preview starts clean and is thrown away after its session ends.",
  },
  {
    icon: ShieldCheck,
    title: "Changes are reviewed",
    text: "Upstream synchronization stops when your local work would be overwritten.",
  },
];

export function Security() {
  return (
    <section id="security" className="relative overflow-hidden border-y border-white/[0.06] bg-[#060a10]">
      <div
        className="pointer-events-none absolute -right-20 top-0 size-[420px] rounded-full bg-[#72f5d1]/[0.07] blur-[120px]"
        aria-hidden
      />
      <div className="relative mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-24">
        <div className="grid items-center gap-12 lg:grid-cols-2 lg:gap-16">
          <Reveal>
            <div className="inline-flex items-center gap-2 rounded-full border border-[#72f5d1]/20 bg-[#72f5d1]/[0.05] px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#72f5d1]">
              <ShieldCheck size={12} /> Security first
            </div>
            <h2 className="mt-5 text-3xl font-semibold tracking-[-0.035em] text-white sm:text-[40px] sm:leading-[1.1]">
              Your machine stays yours.
            </h2>
            <p className="mt-4 max-w-lg text-sm leading-7 text-slate-400">
              Repositories run in isolated cloud sandboxes, not inside the web app process. Your local
              files, credentials and browser session remain untouched.
            </p>

            <ul className="mt-8 space-y-4">
              {points.map((point) => (
                <li key={point.title} className="flex gap-3.5">
                  <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg border border-white/[0.08] bg-white/[0.03] text-[#72f5d1]">
                    <point.icon size={15} />
                  </span>
                  <div>
                    <p className="text-[13px] font-medium text-slate-200">{point.title}</p>
                    <p className="mt-1 text-[12px] leading-6 text-slate-500">{point.text}</p>
                  </div>
                </li>
              ))}
            </ul>

            <Link
              href="/signup"
              className="mt-9 inline-flex h-11 items-center gap-2 rounded-xl bg-[#72f5d1] px-5 text-[13px] font-semibold text-[#04100d] transition hover:bg-[#9af9df]"
            >
              Create your workspace <ArrowRight size={15} />
            </Link>
          </Reveal>

          <Reveal delay={90}>
            <div className="surface-card p-5 sm:p-6">
              <div className="flex items-center justify-between border-b border-white/[0.06] pb-3">
                <span className="font-mono text-[10px] text-slate-500">trust boundary</span>
                <span className="rounded-full border border-[#72f5d1]/25 bg-[#72f5d1]/[0.07] px-2 py-0.5 text-[9px] font-medium text-[#72f5d1]">
                  enforced
                </span>
              </div>

              <div className="mt-5 space-y-3">
                <div className="rounded-xl border border-white/[0.08] bg-black/25 p-3.5">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">
                    Your computer
                  </p>
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {["files", "browser session", "git credentials"].map((item) => (
                      <span
                        key={item}
                        className="rounded-md border border-white/[0.07] px-2 py-1 font-mono text-[10px] text-slate-400"
                      >
                        {item}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-2 px-2 text-[10px] text-slate-600">
                  <span className="h-px flex-1 bg-gradient-to-r from-transparent via-white/15 to-transparent" />
                  no shared storage
                  <span className="h-px flex-1 bg-gradient-to-r from-transparent via-white/15 to-transparent" />
                </div>

                <div className="rounded-xl border border-[#72f5d1]/25 bg-[#72f5d1]/[0.04] p-3.5">
                  <div className="flex items-center justify-between">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#72f5d1]">
                      Isolated sandbox
                    </p>
                    <span className="flex gap-1">
                      <span className="size-1.5 rounded-full bg-[#72f5d1]" />
                      <span className="size-1.5 rounded-full bg-[#72f5d1]/60" />
                      <span className="size-1.5 rounded-full bg-[#72f5d1]/30" />
                    </span>
                  </div>
                  <div className="mt-2.5 grid grid-cols-2 gap-1.5">
                    {["repo checkout", "install + dev server", "ephemeral disk", "time-limited"].map((item) => (
                      <span key={item} className="rounded-md bg-black/30 px-2 py-1.5 font-mono text-[10px] text-slate-300">
                        {item}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-2 px-2 text-[10px] text-slate-600">
                  <span className="h-px flex-1 bg-gradient-to-r from-transparent via-white/15 to-transparent" />
                  public preview URL
                  <span className="h-px flex-1 bg-gradient-to-r from-transparent via-white/15 to-transparent" />
                </div>

                <div className="flex items-center gap-2.5 rounded-xl border border-white/[0.08] bg-black/25 p-3.5">
                  <Globe size={14} className="text-[#8ab4ff]" />
                  <span className="font-mono text-[10px] text-slate-400">preview.repo.dev/owner/app</span>
                  <span className="ml-auto rounded-full bg-white/[0.06] px-2 py-0.5 text-[9px] text-slate-400">
                    browser
                  </span>
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
