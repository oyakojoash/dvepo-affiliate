"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useMessaging } from "../../context/MessagingContext";

const navigation = [
  { label: "Dashboard", icon: "▦", href: "/" },
  { label: "Discover Products", icon: "⌕", href: "/products" },
  { label: "My Promotions", icon: "↗", href: "/promotions" },
  { label: "Referrals & Sales", icon: "▤", href: "/referrals" },
  { label: "Commissions", icon: "◈", href: "/commissions" },
  { label: "Messages", icon: "▱", href: "/messages" },
  { label: "Profile & Settings", icon: "⚙", href: "/settings" },
];

export default function Sidebar({ mobileOpen, onClose }) {
  const pathname = usePathname();
  const { unreadCount } = useMessaging();

  return (
    <>
      {mobileOpen && (
        <button
          type="button"
          aria-label="Close navigation"
          className="fixed inset-0 z-40 bg-slate-950/40 lg:hidden"
          onClick={onClose}
        />
      )}
      <aside className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col bg-slate-950 text-white transition-transform duration-200 lg:translate-x-0 ${mobileOpen ? "translate-x-0" : "-translate-x-full"}`}>
        <div className="flex h-[76px] items-center gap-3 border-b border-white/10 px-6">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-500 text-xl font-bold text-slate-950">D</div>
          <div>
            <p className="text-lg font-bold tracking-wide">Dvepo</p>
            <p className="text-xs text-slate-400">Affiliate Portal</p>
          </div>
          <button type="button" onClick={onClose} className="ml-auto rounded-lg p-2 text-slate-300 hover:bg-white/10 lg:hidden" aria-label="Close menu">✕</button>
        </div>
        <div className="px-4 pt-7">
          <p className="px-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">Workspace</p>
          <nav className="mt-3 space-y-1" aria-label="Main navigation">
            {navigation.map((item) => {
              const active = item.href === pathname;
              const classes = `flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left text-sm transition ${active ? "bg-cyan-500 font-semibold text-slate-950 shadow-lg shadow-cyan-950/20" : "text-slate-300 hover:bg-white/5 hover:text-white"}`;
              const content = <><span className="flex w-5 justify-center text-lg" aria-hidden="true">{item.icon}</span>{item.label}{item.href === "/messages" && unreadCount > 0 && <span className="ml-auto rounded-full bg-cyan-500 px-2 py-0.5 text-[10px] font-bold text-slate-950">{unreadCount > 99 ? "99+" : unreadCount}</span>}{!item.href && <span className="ml-auto rounded-full bg-white/10 px-2 py-0.5 text-[10px]">Soon</span>}</>;
              return item.href ? (
                <Link key={item.label} href={item.href} onClick={onClose} aria-current={active ? "page" : undefined} className={classes}>{content}</Link>
              ) : (
                <button key={item.label} type="button" disabled aria-disabled="true" title={`${item.label} page coming soon`} className={`${classes} cursor-not-allowed opacity-60`}>{content}</button>
              );
            })}
          </nav>
        </div>
        <div className="mt-auto p-4">
          <div className="rounded-xl border border-white/10 bg-white/[0.04] p-4">
            <div className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-emerald-400" /><p className="text-xs font-semibold text-slate-200">Demo workspace</p></div>
            <p className="mt-2 text-xs leading-5 text-slate-400">Dashboard activity and statistics shown are sample data.</p>
          </div>
          <p className="px-2 pt-4 text-[11px] text-slate-500">Dvepo Affiliate · v1.0</p>
        </div>
      </aside>
    </>
  );
}
