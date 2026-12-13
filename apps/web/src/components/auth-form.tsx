"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  Eye,
  EyeOff,
  Github,
  LoaderCircle,
  LockKeyhole,
  Mail,
  ShieldCheck,
  Sparkles,
  UserRound,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Mode = "login" | "signup";

const perks = [
  "Import any public GitHub repository",
  "Isolated cloud sandbox for every project",
  "Live preview link you can share",
];

export function AuthForm({ mode }: { mode: Mode }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(false);
  const isSignup = mode === "signup";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    setLoading(true);
    const supabase = createClient();
    const result = isSignup
      ? await supabase.auth.signUp({
          email,
          password,
          options: { data: { full_name: name }, emailRedirectTo: `${window.location.origin}/auth/callback` },
        })
      : await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);
    if (result.error) {
      setError(result.error.message);
      return;
    }
    if (isSignup && !result.data.session) {
      setNotice("Check your email to confirm your account, then sign in.");
      return;
    }
    router.replace("/dashboard");
    router.refresh();
  }

  async function social(provider: "github" | "google" | "facebook") {
    setError("");
    setLoading(true);
    const supabase = createClient();
    const { error: authError } = await supabase.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: `${window.location.origin}/auth/callback?next=/dashboard`,
        ...(provider === "github" ? { scopes: "read:user user:email read:org" } : {}),
      },
    });
    if (authError) {
      setLoading(false);
      setError(authError.message);
    }
  }

  async function resetPassword() {
    setError("");
    setNotice("");
    if (!email) {
      setError("Enter your email address first, then request a reset link.");
      return;
    }
    setLoading(true);
    const supabase = createClient();
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth/callback`,
    });
    setLoading(false);
    if (resetError) {
      setError(resetError.message);
      return;
    }
    setNotice("Password reset link sent. Check your inbox.");
  }

  return (
    <main className="relative flex min-h-screen overflow-hidden">
      <div className="grid-backdrop pointer-events-none absolute inset-0" aria-hidden />
      <div
        className="pointer-events-none absolute -left-32 top-0 size-[420px] rounded-full bg-[#72f5d1]/[0.07] blur-[130px]"
        aria-hidden
      />
      <div
        className="pointer-events-none absolute -right-32 bottom-0 size-[420px] rounded-full bg-[#4b6bff]/[0.08] blur-[130px]"
        aria-hidden
      />

      {/* brand panel */}
      <aside className="relative hidden w-[46%] max-w-[600px] shrink-0 flex-col justify-between border-r border-white/[0.06] bg-[#060a10]/60 p-10 lg:flex xl:p-14">
        <Link href="/" className="inline-flex items-center gap-2.5">
          <img src="/logo.svg" alt="" width="32" height="32" className="rounded-[10px] ring-1 ring-white/10" />
          <span className="text-[15px] font-semibold tracking-tight text-white">
            repo<span className="text-[#72f5d1]">preview</span>
          </span>
        </Link>

        <div className="max-w-sm">
          <p className="inline-flex items-center gap-2 rounded-full border border-[#72f5d1]/20 bg-[#72f5d1]/[0.05] px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#72f5d1]">
            <Sparkles size={11} /> Cloud dev environment
          </p>
          <h2 className="mt-5 text-[32px] font-semibold leading-[1.12] tracking-[-0.04em] text-white">
            One account.
            <br />
            Every repository.
          </h2>
          <ul className="mt-7 space-y-3">
            {perks.map((perk) => (
              <li key={perk} className="flex items-center gap-2.5 text-[13px] text-slate-400">
                <span className="grid size-5 place-items-center rounded-full bg-[#72f5d1]/12 text-[#72f5d1]">
                  <Check size={11} />
                </span>
                {perk}
              </li>
            ))}
          </ul>

          <div className="mt-9 rounded-2xl border border-white/[0.08] bg-black/25 p-4">
            <div className="flex items-center justify-between border-b border-white/[0.06] pb-2.5">
              <span className="font-mono text-[10px] text-slate-500">workspace / starter-next</span>
              <span className="flex items-center gap-1.5 text-[9px] font-medium text-[#72f5d1]">
                <span className="size-1.5 rounded-full bg-[#72f5d1]" /> live
              </span>
            </div>
            <p className="mt-3 font-mono text-[10px] leading-[1.9] text-slate-500">
              <span className="text-[#72f5d1]">$</span> pnpm dev
              <br />
              <span className="text-slate-400">Ready on localhost:3000</span>
              <span className="animate-caret ml-1 inline-block h-2.5 w-1.5 translate-y-0.5 bg-[#72f5d1]" />
            </p>
          </div>
        </div>

        <p className="flex items-center gap-2 text-[10px] text-slate-600">
          <ShieldCheck size={12} className="text-slate-500" /> Repository code runs in isolated sandboxes.
        </p>
      </aside>

      {/* form panel */}
      <div className="relative flex w-full flex-col items-center justify-center px-5 py-10 sm:px-10">
        <div className="w-full max-w-[420px]">
          <div className="mb-7 flex items-center justify-between">
            <Link
              href="/"
              className="inline-flex items-center gap-2 text-[12px] text-slate-400 transition hover:text-white"
            >
              <ArrowLeft size={14} /> Back to home
            </Link>
            <Link href="/" className="flex items-center gap-2 lg:hidden">
              <img src="/logo.svg" alt="Repo Preview" width="26" height="26" className="rounded-lg" />
              <span className="text-[13px] font-semibold text-white">repopreview</span>
            </Link>
          </div>

          <div className="animate-rise rounded-2xl border border-white/[0.09] bg-[#0a1017]/85 p-6 shadow-[0_40px_100px_-50px_rgba(0,0,0,.9)] backdrop-blur sm:p-8">
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#72f5d1]">
              {isSignup ? "Get started" : "Welcome back"}
            </p>
            <h1 className="mt-2 text-[24px] font-semibold tracking-tight text-white">
              {isSignup ? "Create your account" : "Sign in to your workspace"}
            </h1>
            <p className="mt-2 text-[13px] leading-relaxed text-slate-400">
              {isSignup ? "One account for all your cloud development previews." : "Your projects are waiting right where you left them."}
            </p>

            <div className="mt-6 grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => social("google")}
                disabled={loading}
                className="flex h-10 items-center justify-center gap-2 rounded-lg border border-white/[0.1] bg-white/[0.03] text-[11.5px] font-medium text-slate-200 transition hover:border-white/20 hover:bg-white/[0.07] disabled:opacity-50"
              >
                <span className="text-base font-bold">G</span>
                <span className="hidden sm:inline">Google</span>
              </button>
              <button
                type="button"
                onClick={() => social("github")}
                disabled={loading}
                className="flex h-10 items-center justify-center gap-2 rounded-lg border border-white/[0.1] bg-white/[0.03] text-[11.5px] font-medium text-slate-200 transition hover:border-white/20 hover:bg-white/[0.07] disabled:opacity-50"
              >
                <Github size={15} />
                <span className="hidden sm:inline">GitHub</span>
              </button>
              <button
                type="button"
                onClick={() => social("facebook")}
                disabled={loading}
                className="flex h-10 items-center justify-center gap-2 rounded-lg border border-white/[0.1] bg-white/[0.03] text-[11.5px] font-medium text-slate-200 transition hover:border-white/20 hover:bg-white/[0.07] disabled:opacity-50"
              >
                <span className="text-base font-black text-[#75a7ff]">f</span>
                <span className="hidden sm:inline">Facebook</span>
              </button>
            </div>

            <div className="my-5 flex items-center gap-3">
              <div className="h-px flex-1 bg-white/[0.08]" />
              <span className="text-[10px] uppercase tracking-[0.14em] text-slate-600">or use email</span>
              <div className="h-px flex-1 bg-white/[0.08]" />
            </div>

            <form onSubmit={submit} className="space-y-3.5">
              {isSignup && (
                <label className="block">
                  <span className="mb-1.5 block text-[11.5px] font-medium text-slate-300">Full name</span>
                  <span className="flex h-11 items-center gap-2.5 rounded-lg border border-white/[0.1] bg-[#070c12] px-3 transition focus-within:border-[#72f5d1]/50 focus-within:ring-2 focus-within:ring-[#72f5d1]/10">
                    <UserRound size={15} className="text-slate-500" />
                    <input
                      required
                      autoComplete="name"
                      value={name}
                      onChange={(event) => setName(event.target.value)}
                      placeholder="Your name"
                      className="w-full bg-transparent text-[13px] text-white outline-none placeholder:text-slate-600"
                    />
                  </span>
                </label>
              )}

              <label className="block">
                <span className="mb-1.5 block text-[11.5px] font-medium text-slate-300">Email address</span>
                <span className="flex h-11 items-center gap-2.5 rounded-lg border border-white/[0.1] bg-[#070c12] px-3 transition focus-within:border-[#72f5d1]/50 focus-within:ring-2 focus-within:ring-[#72f5d1]/10">
                  <Mail size={15} className="text-slate-500" />
                  <input
                    required
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="you@example.com"
                    className="w-full bg-transparent text-[13px] text-white outline-none placeholder:text-slate-600"
                  />
                </span>
              </label>

              <label className="block">
                <span className="mb-1.5 flex items-center justify-between text-[11.5px] font-medium text-slate-300">
                  Password
                  {!isSignup && (
                    <button
                      type="button"
                      onClick={resetPassword}
                      className="text-[11px] font-normal text-slate-500 transition hover:text-[#72f5d1]"
                    >
                      Forgot?
                    </button>
                  )}
                </span>
                <span className="flex h-11 items-center gap-2.5 rounded-lg border border-white/[0.1] bg-[#070c12] px-3 transition focus-within:border-[#72f5d1]/50 focus-within:ring-2 focus-within:ring-[#72f5d1]/10">
                  <LockKeyhole size={15} className="text-slate-500" />
                  <input
                    required
                    minLength={8}
                    type={showPassword ? "text" : "password"}
                    autoComplete={isSignup ? "new-password" : "current-password"}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="At least 8 characters"
                    className="w-full bg-transparent text-[13px] text-white outline-none placeholder:text-slate-600"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((value) => !value)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="rounded p-1 text-slate-500 transition hover:text-slate-300"
                  >
                    {showPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                  </button>
                </span>
              </label>

              {error && (
                <p
                  role="alert"
                  className="animate-rise rounded-lg border border-rose-400/20 bg-rose-400/[0.06] px-3 py-2.5 text-[12px] leading-relaxed text-rose-300"
                >
                  {error}
                </p>
              )}
              {notice && (
                <p
                  role="status"
                  className="animate-rise rounded-lg border border-[#72f5d1]/20 bg-[#72f5d1]/[0.06] px-3 py-2.5 text-[12px] leading-relaxed text-[#72f5d1]"
                >
                  {notice}
                </p>
              )}

              <button
                disabled={loading}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#72f5d1] text-[12.5px] font-semibold text-[#04100d] transition hover:bg-[#9af9df] hover:shadow-[0_10px_36px_-14px_rgba(114,245,209,.9)] disabled:cursor-wait disabled:opacity-60"
              >
                {loading ? <LoaderCircle size={15} className="animate-spin" /> : null}
                {isSignup ? "Create account" : "Sign in"}
              </button>
            </form>

            <p className="mt-5 text-center text-[12px] text-slate-500">
              {isSignup ? "Already have an account?" : "New to Repo Preview?"}{" "}
              <Link
                href={isSignup ? "/login" : "/signup"}
                className="font-medium text-[#72f5d1] transition hover:text-[#9af9df]"
              >
                {isSignup ? "Sign in" : "Create an account"}
              </Link>
            </p>
          </div>

          <p className="mt-5 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-[10px] text-slate-600">
            <Link href="/help" className="transition hover:text-slate-400">
              Help &amp; support
            </Link>
            <span>·</span>
            <a
              href="https://github.com/Fiandriananaprime/Repo_preview/blob/main/LICENSE"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 transition hover:text-slate-400"
            >
              Apache-2.0 license <ArrowUpRight size={10} />
            </a>
          </p>
        </div>
      </div>
    </main>
  );
}
