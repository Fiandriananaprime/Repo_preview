"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Github, LoaderCircle, LockKeyhole, Mail, UserRound } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Mode = "login" | "signup";

export function AuthForm({ mode }: { mode: Mode }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(false);
  const isSignup = mode === "signup";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(""); setNotice(""); setLoading(true);
    const supabase = createClient();
    const result = isSignup
      ? await supabase.auth.signUp({ email, password, options: { data: { full_name: name }, emailRedirectTo: `${window.location.origin}/auth/callback` } })
      : await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);
    if (result.error) { setError(result.error.message); return; }
    if (isSignup && !result.data.session) {
      setNotice("Check your email to confirm your account, then sign in.");
      return;
    }
    router.replace("/dashboard"); router.refresh();
  }

  async function social(provider: "github" | "google" | "facebook") {
    setError(""); setLoading(true);
    const supabase = createClient();
    const { error: authError } = await supabase.auth.signInWithOAuth({
      provider,
      options: { redirectTo: `${window.location.origin}/auth/callback?next=/dashboard` },
    });
    if (authError) { setLoading(false); setError(authError.message); }
  }

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden px-5 py-12">
      <div className="pointer-events-none absolute -left-40 top-0 h-[420px] w-[420px] rounded-full bg-[#72f5d1]/[0.07] blur-[120px]" />
      <div className="pointer-events-none absolute -right-40 bottom-0 h-[420px] w-[420px] rounded-full bg-blue-500/[0.07] blur-[120px]" />
      <div className="relative w-full max-w-[440px]">
        <Link href="/" className="mb-8 inline-flex items-center gap-2 text-xs text-slate-400 transition hover:text-white"><ArrowLeft size={14}/> Back to home</Link>
        <div className="rounded-2xl border border-white/[0.09] bg-[#0d131b]/95 p-7 shadow-2xl shadow-black/30 sm:p-9">
          <Link href="/" className="mb-8 flex items-center gap-2.5"><img src="/logo.svg" alt="Repo Preview" width="38" height="38"/><span className="text-sm font-semibold tracking-tight text-white">repo<span className="text-[#72f5d1]">preview</span></span></Link>
          <p className="text-[10px] font-semibold uppercase tracking-[.2em] text-[#72f5d1]">{isSignup ? "Get started" : "Welcome back"}</p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-white">{isSignup ? "Create your account" : "Sign in to your workspace"}</h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-400">{isSignup ? "One account for all your cloud development previews." : "Your projects are waiting right where you left them."}</p>
          <div className="mt-7 grid grid-cols-3 gap-2">
            <button type="button" onClick={() => social("google")} disabled={loading} className="flex h-11 items-center justify-center gap-2 rounded-lg border border-white/10 bg-white/[0.03] text-xs font-medium text-slate-200 transition hover:bg-white/[0.08] disabled:opacity-50"><span className="font-bold text-base">G</span><span className="hidden sm:inline">Google</span></button>
            <button type="button" onClick={() => social("github")} disabled={loading} className="flex h-11 items-center justify-center gap-2 rounded-lg border border-white/10 bg-white/[0.03] text-xs font-medium text-slate-200 transition hover:bg-white/[0.08] disabled:opacity-50"><Github size={16}/><span className="hidden sm:inline">GitHub</span></button>
            <button type="button" onClick={() => social("facebook")} disabled={loading} className="flex h-11 items-center justify-center gap-2 rounded-lg border border-white/10 bg-white/[0.03] text-xs font-medium text-slate-200 transition hover:bg-white/[0.08] disabled:opacity-50"><span className="text-lg font-black text-[#75a7ff]">f</span><span className="hidden sm:inline">Facebook</span></button>
          </div>
          <div className="my-6 flex items-center gap-3"><div className="h-px flex-1 bg-white/[0.08]"/><span className="text-[10px] uppercase tracking-[.14em] text-slate-600">or continue with email</span><div className="h-px flex-1 bg-white/[0.08]"/></div>
          <form onSubmit={submit} className="space-y-4">
            {isSignup && <label className="block"><span className="mb-2 block text-xs font-medium text-slate-300">Full name</span><span className="flex h-11 items-center gap-3 rounded-lg border border-white/10 bg-[#080d13] px-3 focus-within:border-[#72f5d1]/50"><UserRound size={15} className="text-slate-500"/><input required autoComplete="name" value={name} onChange={e=>setName(e.target.value)} placeholder="Your name" className="w-full bg-transparent text-sm text-white outline-none placeholder:text-slate-600"/></span></label>}
            <label className="block"><span className="mb-2 block text-xs font-medium text-slate-300">Email address</span><span className="flex h-11 items-center gap-3 rounded-lg border border-white/10 bg-[#080d13] px-3 focus-within:border-[#72f5d1]/50"><Mail size={15} className="text-slate-500"/><input required type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com" className="w-full bg-transparent text-sm text-white outline-none placeholder:text-slate-600"/></span></label>
            <label className="block"><span className="mb-2 block text-xs font-medium text-slate-300">Password</span><span className="flex h-11 items-center gap-3 rounded-lg border border-white/10 bg-[#080d13] px-3 focus-within:border-[#72f5d1]/50"><LockKeyhole size={15} className="text-slate-500"/><input required minLength={8} type="password" autoComplete={isSignup ? "new-password" : "current-password"} value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 8 characters" className="w-full bg-transparent text-sm text-white outline-none placeholder:text-slate-600"/></span></label>
            {error && <p role="alert" className="rounded-lg border border-rose-400/20 bg-rose-400/[0.06] px-3 py-2.5 text-xs leading-relaxed text-rose-300">{error}</p>}
            {notice && <p role="status" className="rounded-lg border border-[#72f5d1]/20 bg-[#72f5d1]/[0.06] px-3 py-2.5 text-xs leading-relaxed text-[#72f5d1]">{notice}</p>}
            <button disabled={loading} className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#72f5d1] text-xs font-bold text-[#07110f] transition hover:bg-[#9af9df] disabled:cursor-wait disabled:opacity-60">{loading ? <LoaderCircle size={15} className="animate-spin"/> : null}{isSignup ? "Create account" : "Sign in"}</button>
          </form>
          <p className="mt-6 text-center text-xs text-slate-500">{isSignup ? "Already have an account?" : "New to Repo Preview?"} <Link href={isSignup ? "/login" : "/signup"} className="font-semibold text-[#72f5d1] hover:underline">{isSignup ? "Sign in" : "Create an account"}</Link></p>
        </div>
        <p className="mt-5 text-center text-[10px] leading-relaxed text-slate-600"><Link href="/help" className="hover:text-slate-400">Help & support</Link><span className="mx-2">·</span><a href="https://github.com/Fiandriananaprime/Repo_preview/blob/main/LICENSE" target="_blank" rel="noreferrer" className="hover:text-slate-400">Apache-2.0 license</a></p>
      </div>
    </main>
  );
}
