"use client";

import Link from "next/link";
import { useAffiliateAuth } from "../../context/AffiliateAuthContext";
import { useMessaging } from "../../context/MessagingContext";

export default function Header({ title, onMenuClick }) {
  const { affiliate, logout } = useAffiliateAuth();
  const { unreadCount } = useMessaging();
  const displayName = affiliate?.name ?? "Affiliate";
  const initials = displayName.split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase();

  return (
    <header className="sticky top-0 z-30 flex h-[76px] items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-6 lg:px-8">
      <div className="flex items-center gap-3">
        <button type="button" onClick={onMenuClick} className="rounded-lg border border-slate-200 p-2 text-slate-700 hover:bg-slate-50 lg:hidden" aria-label="Open navigation">☰</button>
        <div>
          <p className="text-xs text-slate-500">Affiliate workspace</p>
          <h1 className="text-lg font-bold tracking-tight sm:text-xl">{title}</h1>
        </div>
      </div>
      <div className="flex items-center gap-3">
        <Link href="/messages" className="relative rounded-lg p-2 text-slate-600" aria-label={`${unreadCount} unread messages`} title={`${unreadCount} unread messages`}>
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-5 w-5"><path strokeLinecap="round" strokeLinejoin="round" d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" /></svg>
          {unreadCount > 0 && <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-cyan-600 px-1 text-[9px] font-bold text-white">{unreadCount}</span>}
        </Link>
        <div className="flex items-center gap-3 border-l border-slate-200 pl-3 sm:pl-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-cyan-100 text-sm font-bold text-cyan-800">{initials}</div>
          <div className="hidden sm:block"><p className="text-sm font-semibold">{displayName}</p><p className="text-xs capitalize text-slate-500">{affiliate?.status ?? "Affiliate"} account</p></div>
          <button type="button" onClick={() => logout().catch(() => {})} className="ml-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50" aria-label="Sign out">Sign out</button>
        </div>
      </div>
    </header>
  );
}
