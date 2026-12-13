"use client";

import { useState } from "react";
import { Minus, Plus } from "lucide-react";
import { Reveal } from "./reveal";

const faq = [
  {
    q: "What can I preview today?",
    a: "Repo Preview is in beta. The workspace, account system and repository inspection flow are live. Cloud execution and live preview URLs are being rolled out carefully, with isolation and security checks first.",
  },
  {
    q: "Do I need to install anything?",
    a: "No. Repo Preview runs in your browser. There is no CLI, no Node version to manage, and no dependencies to install on your computer.",
  },
  {
    q: "Can I preview any GitHub repository?",
    a: "Any public repository with a supported package manager is a valid target. Monorepos and full-stack projects are supported through automatic detection of the app directory and start command.",
  },
  {
    q: "Are private repositories supported?",
    a: "Not yet. Private repository access needs a GitHub OAuth connection with narrowly scoped permissions. It is being prepared and will be announced in the repository.",
  },
  {
    q: "Is my machine or data at risk?",
    a: "Repository code is designed to run in isolated cloud sandboxes with no access to your application secrets, local files or git credentials. Your machine is never used to execute project code.",
  },
  {
    q: "Where do I report a bug or a security issue?",
    a: "Report ordinary bugs in the public GitHub issues. For security problems, use GitHub private vulnerability reporting instead of a public issue.",
  },
];

export function Faq() {
  const [open, setOpen] = useState<number | null>(0);

  return (
    <section id="faq" className="relative">
      <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-24">
        <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
          <Reveal>
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#72f5d1]">FAQ</p>
            <h2 className="mt-4 text-3xl font-semibold tracking-[-0.035em] text-white sm:text-[38px] sm:leading-[1.1]">
              Questions,
              <br />
              answered.
            </h2>
            <p className="mt-4 max-w-sm text-sm leading-7 text-slate-400">
              Still stuck? Open an issue on GitHub or read the help center for current status.
            </p>
            <a
              href="/help"
              className="mt-5 inline-flex items-center gap-1.5 text-[13px] font-medium text-[#72f5d1] hover:text-[#9af9df]"
            >
              Visit the help center →
            </a>
          </Reveal>

          <Reveal delay={80}>
            <div className="divide-y divide-white/[0.07] overflow-hidden rounded-2xl border border-white/[0.08] bg-white/[0.015]">
              {faq.map((item, index) => {
                const isOpen = open === index;
                return (
                  <div key={item.q}>
                    <button
                      type="button"
                      onClick={() => setOpen(isOpen ? null : index)}
                      aria-expanded={isOpen}
                      className="flex w-full items-start justify-between gap-4 px-5 py-4 text-left transition hover:bg-white/[0.02] sm:px-6"
                    >
                      <span className={`text-[13.5px] font-medium ${isOpen ? "text-white" : "text-slate-300"}`}>
                        {item.q}
                      </span>
                      <span
                        className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border transition ${
                          isOpen
                            ? "border-[#72f5d1]/40 bg-[#72f5d1]/10 text-[#72f5d1]"
                            : "border-white/10 text-slate-500"
                        }`}
                      >
                        {isOpen ? <Minus size={11} /> : <Plus size={11} />}
                      </span>
                    </button>
                    <div className="accordion-panel" data-open={isOpen}>
                      <div>
                        <p className="px-5 pb-5 text-[12.5px] leading-6 text-slate-400 sm:px-6">{item.a}</p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
