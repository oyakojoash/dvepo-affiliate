"use client";

import { useState } from "react";
import Link from "next/link";
import Header from "./components/layout/Header";
import Sidebar from "./components/layout/Sidebar";
import { getDashboardMetrics, getRecentActivity, getTopPromotions } from "./services/dashboardService";
import { useAffiliateAuth } from "./context/AffiliateAuthContext";

const chartValues = [34, 48, 40, 58, 46, 66, 52, 72, 61, 84, 69, 92];
const chartLabels = ["1", "3", "5", "7", "9", "11", "13", "15", "17", "19", "21", "23"];
const money = (value) => `KSh ${value.toLocaleString("en-KE")}`;

function StatCard({ icon, label, value, note, accent }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3"><p className="text-sm font-medium text-slate-500">{label}</p><span className={`flex h-10 w-10 items-center justify-center rounded-xl text-lg ${accent}`} aria-hidden="true">{icon}</span></div>
      <p className="mt-4 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">{value}</p>
      <p className="mt-2 text-xs text-slate-500">{note}</p>
    </div>
  );
}

export default function Home() {
  const { affiliate } = useAffiliateAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [period, setPeriod] = useState("30 days");
  const [activityFilter, setActivityFilter] = useState("all");
  const metrics = getDashboardMetrics();
  const topPromotions = getTopPromotions();
  const activities = getRecentActivity();
  const visibleActivities = activityFilter === "all" ? activities : activities.filter((item) => item.status === activityFilter);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Sidebar mobileOpen={mobileOpen} onClose={() => setMobileOpen(false)} />
      <div className="min-h-screen lg:pl-64">
        <Header title="Dashboard" onMenuClick={() => setMobileOpen(true)} />
        <main className="mx-auto max-w-[1600px] p-4 sm:p-6 lg:p-8">
          <section className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div><p className="text-sm font-medium text-cyan-700">Affiliate workspace</p><h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Welcome back{affiliate?.name ? `, ${affiliate.name.split(" ")[0]}` : ""}!</h2><p className="mt-2 max-w-xl text-sm leading-6 text-slate-500">Here&apos;s how your affiliate promotions are performing. Keep sharing products your audience loves.</p></div>
            <Link href="/products" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-cyan-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-cyan-700 focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:ring-offset-2"><span aria-hidden="true">＋</span>Discover products</Link>
          </section>

          <section aria-label="Affiliate performance summary">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2"><h3 className="text-base font-bold text-slate-900">Performance overview</h3><label className="sr-only" htmlFor="period">Dashboard date range</label><select id="period" value={period} onChange={(event) => setPeriod(event.target.value)} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100"><option>7 days</option><option>30 days</option><option>90 days</option></select></div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 2xl:grid-cols-4">
              <StatCard icon="↗" label="Referral clicks" value={metrics.referralClicks.toLocaleString("en-KE")} note="Tracked clicks across active promotions" accent="bg-cyan-50 text-cyan-700" />
              <StatCard icon="▣" label="Attributed orders" value={metrics.attributedOrders.toLocaleString("en-KE")} note="Orders linked to your referral codes" accent="bg-emerald-50 text-emerald-700" />
              <StatCard icon="％" label="Conversion rate" value={`${metrics.conversionRate.toFixed(2)}%`} note="Attributed orders ÷ tracked clicks" accent="bg-sky-50 text-sky-700" />
              <StatCard icon="KSh" label="Total commissions earned" value={money(metrics.totalCommissionsEarnedKsh)} note="Pending, payable, and paid commissions" accent="bg-amber-50 text-amber-700" />
            </div>
            <div className="mt-4 grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 text-sm sm:grid-cols-3">
              <p className="text-slate-600">Pending <strong className="ml-2 text-slate-900">{money(metrics.pendingCommissionsKsh)}</strong></p>
              <p className="text-slate-600">Payable <strong className="ml-2 text-slate-900">{money(metrics.payableCommissionsKsh)}</strong></p>
              <p className="text-slate-600">Paid <strong className="ml-2 text-slate-900">{money(metrics.paidCommissionsKsh)}</strong></p>
            </div>
          </section>

          <section className="mt-7 grid grid-cols-1 gap-5 xl:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm xl:col-span-2 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="font-bold text-slate-900">Referral activity</h3><p className="mt-1 text-sm text-slate-500">Illustrative clicks throughout the selected period</p></div><span className="rounded-lg bg-cyan-50 px-3 py-2 text-xs font-semibold text-cyan-700">{period}</span></div>
              <div className="mt-7 flex h-52 items-end gap-2 border-b border-l border-slate-100 px-2 sm:h-64 sm:gap-3 sm:px-4" role="img" aria-label="Illustrative bar chart of referral clicks over twelve intervals">
                {chartValues.map((value, index) => <div key={chartLabels[index]} className="group flex h-full flex-1 flex-col items-center justify-end gap-2"> <div className="relative w-full max-w-9 rounded-t-md bg-cyan-500 transition-colors group-hover:bg-cyan-700" style={{ height: `${value}%` }} title={`${value} illustrative clicks`} />{index % 2 === 0 && <span className="pb-2 text-[10px] text-slate-400 sm:text-xs">{chartLabels[index]}</span>}</div>)}
              </div>
              <div className="mt-3 flex items-center justify-between text-xs text-slate-400"><span>Earlier</span><span>Recent</span></div>
            </div>
            <div className="flex flex-col rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"><div><h3 className="font-bold text-slate-900">Your next step</h3><p className="mt-1 text-sm text-slate-500">Discover more eligible products to promote.</p></div><div className="my-6 flex flex-1 flex-col items-center justify-center rounded-xl bg-cyan-50 px-5 py-7 text-center"><div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-2xl text-cyan-700 shadow-sm" aria-hidden="true">↗</div><h4 className="mt-4 font-bold text-slate-900">Grow your reach</h4><p className="mt-2 text-sm leading-6 text-slate-600">Find products from participating merchants that match your audience.</p></div><Link href="/products" className="flex min-h-11 items-center justify-center rounded-lg border border-cyan-200 px-4 py-3 text-sm font-semibold text-cyan-700 transition hover:bg-cyan-50 focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:ring-offset-2">Browse products</Link></div>
          </section>

          <section className="mt-7 grid grid-cols-1 gap-5 2xl:grid-cols-5">
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm 2xl:col-span-3">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-5 sm:p-6"><div><h3 className="font-bold text-slate-900">Top-performing promotions</h3><p className="mt-1 text-sm text-slate-500">Ranked by attributed orders</p></div><span className="text-xs font-medium text-slate-500">Demo records</span></div>
              <div className="divide-y divide-slate-100">{topPromotions.map((item) => <div key={item.id} className="flex flex-wrap items-center gap-3 p-4 sm:flex-nowrap sm:px-6"><div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-cyan-50 text-sm font-bold text-cyan-800" aria-hidden="true">{item.product?.name.split(" ").map((part) => part[0]).join("").slice(0, 2)}</div><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold text-slate-900">{item.product?.name}</p><p className="mt-1 text-xs text-slate-500">{item.product?.merchantName} · {item.product?.category}</p></div><div className="w-[calc(50%-0.5rem)] sm:w-20 sm:text-right"><p className="text-sm font-semibold text-slate-800">{item.orders}</p><p className="text-xs text-slate-500">Orders</p></div><div className="w-[calc(50%-0.5rem)] sm:w-28 sm:text-right"><p className="text-sm font-semibold text-slate-800">{money(item.earnedKsh)}</p><p className="text-xs text-slate-500">Commission earned</p></div></div>)}</div>
            </div>
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm 2xl:col-span-2">
              <div className="border-b border-slate-100 p-5 sm:p-6"><h3 className="font-bold text-slate-900">Recent activity</h3><p className="mt-1 text-sm text-slate-500">Referral and commission events from sample records</p><label className="sr-only" htmlFor="activity-filter">Filter recent activity</label><select id="activity-filter" value={activityFilter} onChange={(event) => setActivityFilter(event.target.value)} className="mt-4 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100"><option value="all">All activity</option><option value="attributed">Attributed referrals</option><option value="unattributed">Unattributed visits</option><option value="pending">Pending commissions</option><option value="payable">Payable commissions</option><option value="paid">Paid commissions</option></select></div>
              <div className="divide-y divide-slate-100">{visibleActivities.map((item) => <div key={item.id} className="p-4 sm:px-5"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="truncate text-sm font-semibold text-slate-800">{item.title}</p><p className="mt-1 text-xs text-slate-500">{item.detail}</p><p className="mt-2 text-[11px] text-slate-400">{new Date(item.occurredAt).toLocaleDateString("en-KE", { timeZone: "UTC" })} · {item.id}</p></div><div className="shrink-0 text-right">{item.amountKsh !== null && <p className="text-sm font-semibold text-slate-900">{money(item.amountKsh)}</p>}<span className={`mt-2 inline-flex rounded-full px-2 py-1 text-[10px] font-medium ${item.status === "paid" || item.status === "payable" || item.status === "attributed" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>{item.status}</span></div></div></div>)}{visibleActivities.length === 0 && <p className="p-6 text-center text-sm text-slate-500">No sample activity matches this filter.</p>}</div>
            </div>
          </section>
          <footer className="mt-8 flex flex-col gap-2 border-t border-slate-200 py-5 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between"><p>© Dvepo Affiliate Portal</p><p>Demo dashboard · Figures are illustrative only</p></footer>
        </main>
      </div>
    </div>
  );
}
