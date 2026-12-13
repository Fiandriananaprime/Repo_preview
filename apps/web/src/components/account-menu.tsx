"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronDown, LogOut, UserRound } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type AccountMenuProps = {
  userName: string;
  email: string;
  avatarUrl?: string;
};

export function AccountMenu({ userName, email, avatarUrl }: AccountMenuProps) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  async function signOut() {
    setLoading(true);
    const supabase = createClient();
    const { error } = await supabase.auth.signOut();
    if (error) {
      setLoading(false);
      return;
    }
    window.location.assign("/");
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-2.5 py-2 text-xs font-semibold text-slate-200 transition hover:bg-white/[0.08]"
      >
        {avatarUrl ? (
          <img src={avatarUrl} alt="" className="size-7 rounded-full object-cover" />
        ) : (
          <span className="grid size-7 place-items-center rounded-full bg-[#72f5d1] text-[11px] font-bold text-[#07110f]">
            {userName.slice(0, 1).toUpperCase()}
          </span>
        )}
        <span className="hidden max-w-28 truncate sm:inline">{userName}</span>
        <ChevronDown size={13} className="text-slate-500" />
      </button>

      {open && (
        <div role="menu" className="absolute right-0 top-full z-50 mt-2 w-60 rounded-xl border border-white/10 bg-[#101720] p-2 shadow-2xl">
          <div className="border-b border-white/[0.07] px-3 py-2.5">
            <p className="truncate text-xs font-semibold text-white">{userName}</p>
            <p className="mt-1 truncate text-[10px] text-slate-500">{email}</p>
          </div>
          <Link
            href="/dashboard"
            role="menuitem"
            onClick={() => setOpen(false)}
            className="mt-1 flex items-center gap-2 rounded-lg px-3 py-2.5 text-xs text-slate-300 hover:bg-white/[0.06] hover:text-white"
          >
            <UserRound size={14} /> My workspace
          </Link>
          <button
            type="button"
            role="menuitem"
            disabled={loading}
            onClick={signOut}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-xs text-rose-300 hover:bg-rose-400/[0.08] disabled:opacity-50"
          >
            <LogOut size={14} /> {loading ? "Signing out…" : "Sign out"}
          </button>
        </div>
      )}
    </div>
  );
}
