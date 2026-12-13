"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { parseRepoUrl } from "@/lib/github";
import Link from "next/link";
import { ArrowRight, Check, Github, LoaderCircle, TriangleAlert } from "lucide-react";

type Repo = { owner: string; name: string };
type State = "idle" | "checking" | "ready";

const checks = ["Repository reachable", "Project manifest inspected", "Runtime and port planned"];

export function ImportWidget({ compact = false }: { compact?: boolean }) {
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const [state, setState] = useState<State>("idle");
  const [step, setStep] = useState(0);
  const [repo, setRepo] = useState<Repo | null>(null);

  const parsed = useMemo(() => parseRepoUrl(url), [url]);

  useEffect(() => {
    if (state !== "checking") return;
    if (step >= checks.length) {
      const done = setTimeout(() => setState("ready"), 420);
      return () => clearTimeout(done);
    }
    const next = setTimeout(() => setStep((value) => value + 1), 560);
    return () => clearTimeout(next);
  }, [state, step]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!parsed) {
      setError("Enter a GitHub link, for example github.com/owner/repository.");
      setState("idle");
      return;
    }
    setError("");
    setRepo(parsed);
    setStep(0);
    setState("checking");
  }

  function reset() {
    setState("idle");
    setStep(0);
    setError("");
  }

  const busy = state === "checking";

  return (
    <div className={compact ? "" : "w-full max-w-[520px]"}>
      <form onSubmit={submit} className="group">
        <div
          className={`flex flex-col gap-2 rounded-2xl border bg-[#080d13]/90 p-2 shadow-[0_18px_60px_-30px_rgba(0,0,0,.9)] backdrop-blur transition sm:flex-row sm:items-center ${
            error ? "border-rose-400/40" : "border-white/[0.1] focus-within:border-[#72f5d1]/45"
          }`}
        >
          <label htmlFor="hero-repo" className="sr-only">
            GitHub repository URL
          </label>
          <div className="flex flex-1 items-center gap-2.5 px-2 py-1.5">
            <Github size={16} className="shrink-0 text-slate-500" />
            <input
              id="hero-repo"
              value={url}
              onChange={(event) => {
                setUrl(event.target.value);
                if (error) setError("");
                if (state === "ready") reset();
              }}
              placeholder="https://github.com/owner/repository"
              autoComplete="off"
              spellCheck={false}
              className="w-full min-w-0 bg-transparent text-[13px] text-white outline-none placeholder:text-slate-600 sm:text-sm"
            />
            {parsed && state === "idle" && (
              <span className="hidden shrink-0 items-center gap-1 rounded-full bg-[#72f5d1]/10 px-2 py-1 text-[10px] font-medium text-[#72f5d1] sm:inline-flex">
                <Check size={11} /> Looks valid
              </span>
            )}
          </div>
          <button
            type="submit"
            disabled={busy}
            className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#72f5d1] px-5 text-[13px] font-semibold text-[#04100d] transition hover:bg-[#9af9df] disabled:cursor-wait disabled:opacity-80"
          >
            {busy ? <LoaderCircle size={15} className="animate-spin" /> : null}
            {busy ? "Inspecting" : "Preview repo"}
            {!busy && <ArrowRight size={15} />}
          </button>
        </div>
      </form>

      <div aria-live="polite" className="min-h-[26px]">
        {error && (
          <p className="mt-2.5 inline-flex items-center gap-1.5 text-[12px] text-rose-300">
            <TriangleAlert size={12} /> {error}
          </p>
        )}
        {state === "idle" && !error && (
          <p className="mt-2.5 text-[11px] text-slate-600">
            Public repositories · Real browser preview · No local install
          </p>
        )}
      </div>

      {(state === "checking" || state === "ready") && repo && (
        <div className="animate-rise mt-3 overflow-hidden rounded-2xl border border-[#72f5d1]/20 bg-[#07100e]/90 backdrop-blur">
          <div className="flex items-center gap-2.5 border-b border-white/[0.06] px-4 py-3">
            <span className="grid size-7 place-items-center rounded-lg bg-[#72f5d1]/12 text-[#72f5d1]">
              <Github size={14} />
            </span>
            <span className="min-w-0 truncate font-mono text-[12px] text-slate-200">
              {repo.owner}
              <span className="text-slate-600">/</span>
              {repo.name}
            </span>
            <span className="ml-auto shrink-0 rounded-full border border-white/10 px-2 py-0.5 text-[9px] uppercase tracking-[0.12em] text-slate-500">
              public
            </span>
          </div>
          <ul className="space-y-2 px-4 py-3.5">
            {checks.map((label, index) => {
              const done = state === "ready" || step > index;
              const active = state === "checking" && step === index;
              return (
                <li key={label} className="flex items-center gap-2.5 text-[12px]">
                  <span
                    className={`grid size-4 shrink-0 place-items-center rounded-full border ${
                      done
                        ? "border-[#72f5d1]/40 bg-[#72f5d1]/15 text-[#72f5d1]"
                        : active
                          ? "border-[#72f5d1]/40 text-[#72f5d1]"
                          : "border-white/10 text-slate-700"
                    }`}
                  >
                    {done ? <Check size={10} /> : active ? <LoaderCircle size={9} className="animate-spin" /> : null}
                  </span>
                  <span className={done || active ? "text-slate-300" : "text-slate-600"}>{label}</span>
                </li>
              );
            })}
          </ul>
          {state === "ready" && (
            <div className="animate-rise border-t border-white/[0.06] bg-white/[0.015] px-4 py-3.5">
              <p className="text-[11px] leading-relaxed text-slate-500">
                Ready to launch in an isolated sandbox. Create a workspace to run this repository.
              </p>
              <Link
                href="/signup"
                className="mt-2.5 inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#72f5d1] hover:text-[#9af9df]"
              >
                Create workspace and continue <ArrowRight size={13} />
              </Link>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
