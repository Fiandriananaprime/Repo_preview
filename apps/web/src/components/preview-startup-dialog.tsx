"use client";

import { AlertCircle, Check, LoaderCircle, X } from "lucide-react";
import { explainPreviewError } from "@/lib/preview-errors";

const steps = [
  { id: "cloning", label: "Cloning repository" },
  { id: "installing", label: "Installing dependencies" },
  { id: "starting", label: "Starting server" },
  { id: "checking", label: "Checking preview" },
] as const;

function stageIndex(stage: string | null | undefined) {
  if (stage === "installing") return 1;
  if (stage === "starting") return 2;
  if (stage === "checking") return 3;
  return 0;
}

type Props = {
  open: boolean;
  projectName: string;
  stage?: string | null;
  error?: string;
  onClose: () => void;
  onRetry?: () => void;
};

export function PreviewStartupDialog({ open, projectName, stage, error, onClose, onRetry }: Props) {
  if (!open) return null;
  const current = stageIndex(stage);
  const info = error ? explainPreviewError(error) : null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Preview startup"
      className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-sm rounded-2xl border border-white/10 bg-[#0a1017] p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-white">
              {info ? info.title : "Starting preview"}
            </h2>
            <p className="mt-1 truncate text-[11px] text-slate-400">{projectName}</p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg p-1 text-slate-400 transition hover:text-white"
          >
            <X size={15} />
          </button>
        </div>

        {info ? (
          <div className="mt-4">
            <div className="flex gap-2 rounded-lg border border-rose-400/20 bg-rose-400/[0.06] p-3 text-[11px] text-rose-100">
              <AlertCircle size={14} className="mt-0.5 shrink-0" />
              <span>{info.hint}</span>
            </div>
            <details className="mt-3 text-[10px] text-slate-400">
              <summary className="cursor-pointer select-none">Technical details</summary>
              <pre className="mt-2 max-h-32 overflow-auto whitespace-pre-wrap break-words rounded-lg border border-white/10 bg-[#080d12] p-2 font-mono text-[10px] leading-relaxed text-slate-300">
                {info.details}
              </pre>
            </details>
            <div className="mt-4 flex justify-end gap-2">
              <button
                onClick={onClose}
                className="inline-flex h-8 items-center rounded-lg border border-white/10 px-3 text-[11px] text-slate-300 transition hover:bg-white/[0.04]"
              >
                Close
              </button>
              {onRetry && (
                <button
                  onClick={onRetry}
                  className="inline-flex h-8 items-center rounded-lg bg-[#72f5d1] px-3 text-[11px] font-semibold text-[#04100d] transition hover:bg-[#9af9df]"
                >
                  Try again
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="mt-4">
            <ol className="space-y-2.5">
              {steps.map((step, index) => {
                const done = index < current;
                const active = index === current;
                return (
                  <li key={step.id} className="flex items-center gap-2.5 text-[12px]">
                    <span
                      className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border ${
                        done
                          ? "border-[#72f5d1]/30 bg-[#72f5d1]/10 text-[#72f5d1]"
                          : active
                            ? "border-[#72f5d1]/30 text-[#72f5d1]"
                            : "border-white/10 text-slate-600"
                      }`}
                    >
                      {done ? <Check size={11} /> : active ? <LoaderCircle size={11} className="animate-spin" /> : <span className="h-1 w-1 rounded-full bg-current" />}
                    </span>
                    <span className={done || active ? "text-slate-200" : "text-slate-500"}>{step.label}</span>
                  </li>
                );
              })}
            </ol>
            <p className="mt-4 text-[10px] text-slate-500">
              Keep this page open. This usually takes under a minute.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
