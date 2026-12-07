"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Header from "./components/layout/Header";
import Sidebar from "./components/layout/Sidebar";
import { useAffiliateAuth } from "./context/AffiliateAuthContext";
import { formatFinancialAmount, getAffiliateFinancials } from "./services/commissionService";
import { buildReferralAnalytics } from "./services/referralAnalyticsService";

function SummaryCard({ label, value, note }) {
  return <article className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
    <p className="text-sm font-medium text-slate-500">{label}</p>
    <p className="mt-3 text-2xl font-bold tracking-tight text-slate-900">{value}</p>
    <p className="mt-2 text-xs text-slate-500">{note}</p>
  </article>;
}

export default function Home() {
  const { affiliate, logout } = useAffiliateAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [financials, setFinancials] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retryCount, setRetryCount] = useState(0);
  const analytics = useMemo(() => buildReferralAnalytics([], [], financials?.earnings || []), [financials]);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    getAffiliateFinancials({ signal: controller.signal })
      .then((result) => { if (active) setFinancials(result); })
      .catch((reason) => {
        if (!active || controller.signal.aborted) return;
        setError(reason?.message || "Your financial summary could not be loaded.");
        if (reason?.status === 401) void logout().catch(() => {});
      })
      .finally(() => { if (active && !controller.signal.aborted) setLoading(false); });
    return () => { active = false; controller.abort(); };
  }, [logout, retryCount]);

  const summary = financials?.summary || {};

  return <div className="min-h-screen bg-slate-50 text-slate-900">
    <Sidebar mobileOpen={mobileOpen} onClose={() => setMobileOpen(false)} />
    <div className="min-h-screen lg:pl-64">
      <Header title="Dashboard" onMenuClick={() => setMobileOpen(true)} />
      <main className="mx-auto max-w-7xl p-4 sm:p-6 lg:p-8">
        <section className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-sm font-medium text-cyan-700">Affiliate workspace</p>
            <h2 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">Welcome back{affiliate?.name ? `, ${affiliate.name.split(" ")[0]}` : ""}!</h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">Your summary uses authenticated financial records from Dvepo. Product-level referral details are available in Referrals &amp; Sales.</p>
          </div>
          <Link href="/products" className="inline-flex min-h-11 items-center justify-center rounded-lg bg-cyan-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-cyan-700">Discover products</Link>
        </section>

        {loading && <p role="status" className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">Loading your backend financial summary…</p>}
        {!loading && error && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-800"><p>{error}</p><button type="button" onClick={() => { setLoading(true); setError(""); setRetryCount((count) => count + 1); }} className="mt-3 rounded-lg border border-rose-300 px-3 py-2 font-semibold hover:bg-rose-100">Retry</button></div>}
        {!loading && !error && <>
          {financials?.earnings?.length === 0 && <p className="mb-4 rounded-lg border border-slate-200 bg-white p-4 text-sm text-slate-600">No earning records are available yet.</p>}
          <section aria-label="Backend financial summary" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <SummaryCard label="Commission-bearing orders" value={analytics.totals.commissionBearingOrderCount.toLocaleString("en-KE")} note="Distinct non-void orders in earning records" />
            <SummaryCard label="Payment-confirmed orders" value={analytics.totals.paymentConfirmedOrderCount.toLocaleString("en-KE")} note="Distinct orders with availableAt" />
            <SummaryCard label="Gross affiliate commission" value={formatFinancialAmount(analytics.totals.grossAffiliateCommissionKsh)} note="Recorded gross, including earnings later marked void" />
            <SummaryCard label="Refund deductions" value={formatFinancialAmount(analytics.totals.refundDeductionsKsh)} note="Backend-reported affiliate refund amounts" />
          </section>
          <section className="mt-4 grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-5 text-sm sm:grid-cols-2 xl:grid-cols-4">
            <p className="text-slate-600">Pending <strong className="ml-2 text-slate-900">{formatFinancialAmount(summary.pendingKsh)}</strong></p>
            <p className="text-slate-600">Available <strong className="ml-2 text-slate-900">{formatFinancialAmount(summary.availableKsh)}</strong></p>
            <p className="text-slate-600">Payout pending <strong className="ml-2 text-slate-900">{formatFinancialAmount(summary.payoutPendingKsh)}</strong></p>
            <p className="text-slate-600">Paid <strong className="ml-2 text-slate-900">{formatFinancialAmount(summary.paidKsh)}</strong></p>
          </section>
          <section className="mt-7 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <h3 className="font-bold">Referral analytics</h3>
            <p className="mt-1 max-w-3xl text-sm leading-6 text-slate-500">The backend does not provide click counts, attributed customer counts, or conversion rates. Order totals exclude void earnings; pending earnings are not presented as paid.</p>
            <Link href="/referrals" className="mt-4 inline-flex min-h-10 items-center rounded-lg border border-cyan-200 px-4 py-2 text-sm font-semibold text-cyan-800 hover:bg-cyan-50">View product referral performance</Link>
          </section>
        </>}
      </main>
    </div>
  </div>;
}
