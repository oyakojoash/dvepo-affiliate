"use client";

import { useMemo, useState } from "react";
import Header from "../components/layout/Header";
import Sidebar from "../components/layout/Sidebar";
import { getCommissionAdjustments, getCommissionSummary, getCommissions, getPayoutHistory } from "../services/commissionService";

const money = (value) => `KSh ${Number(value || 0).toLocaleString("en-KE", { maximumFractionDigits: 2 })}`;
const date = (value) => new Date(value).toLocaleDateString("en-KE", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const statuses = ["pending", "payable", "paid", "reversed", "disputed"];
const badgeStyle = {
  pending: "bg-amber-50 text-amber-700",
  payable: "bg-emerald-50 text-emerald-700",
  paid: "bg-cyan-50 text-cyan-800",
  reversed: "bg-rose-50 text-rose-700",
  disputed: "bg-violet-50 text-violet-700",
};

function SummaryCard({ label, amount, description, accent }) {
  return <article className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"><p className="text-sm font-medium text-slate-500">{label}</p><p className="mt-3 text-2xl font-bold tracking-tight text-slate-900">{money(amount)}</p><p className={`mt-2 text-xs ${accent}`}>{description}</p></article>;
}

export default function CommissionsPage() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [status, setStatus] = useState("");
  const [purchaseType, setPurchaseType] = useState("");
  const [search, setSearch] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const summary = useMemo(() => getCommissionSummary(), []);
  const adjustments = useMemo(() => getCommissionAdjustments(), []);
  const payouts = useMemo(() => getPayoutHistory(), []);
  const rows = useMemo(() => getCommissions({ status, purchaseType, search, from, to }), [status, purchaseType, search, from, to]);

  return <div className="min-h-screen bg-slate-50 text-slate-900">
    <Sidebar mobileOpen={mobileOpen} onClose={() => setMobileOpen(false)} />
    <div className="min-h-screen lg:pl-64">
      <Header title="Commissions" onMenuClick={() => setMobileOpen(true)} />
      <main className="mx-auto max-w-[1600px] p-4 sm:p-6 lg:p-8">
        <section className="mb-7 flex flex-col justify-between gap-3 sm:flex-row sm:items-end"><div><p className="text-sm font-medium text-cyan-700">Earnings overview</p><h2 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">Your commissions</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">Track eligible earnings, confirmation status, payouts, and refund adjustments.</p></div><span className="w-fit rounded-full border border-cyan-100 bg-cyan-50 px-3 py-1.5 text-xs font-semibold text-cyan-800">Sample data</span></section>

        <section aria-label="Commission totals" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
          <SummaryCard label="Total earned" amount={summary.totalEarnedKsh} description="Eligible commission allocations" accent="text-slate-500" />
          <SummaryCard label="Pending" amount={summary.pendingKsh} description="Awaiting both confirmations" accent="text-amber-700" />
          <SummaryCard label="Payable" amount={summary.payableKsh} description="Available for payout" accent="text-emerald-700" />
          <SummaryCard label="Already paid" amount={summary.paidKsh} description="Included in payout history" accent="text-cyan-700" />
          <SummaryCard label="Reversed" amount={summary.reversedKsh} description="Refund adjustments recorded" accent="text-rose-700" />
        </section>

        <section className="mt-7 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 p-5 sm:p-6"><div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="font-bold">Commission history</h3><p className="mt-1 text-sm text-slate-500">Only this affiliate&apos;s allocated earnings are shown.</p></div><span className="text-xs text-slate-400">{rows.length} {rows.length === 1 ? "record" : "records"}</span></div>
            <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
              <label className="xl:col-span-2"><span className="sr-only">Search commission history</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search reference or merchant" className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100" /></label>
              <label><span className="sr-only">Filter by status</span><select value={status} onChange={(event) => setStatus(event.target.value)} className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-cyan-500"><option value="">All statuses</option>{statuses.map((item) => <option key={item} value={item}>{item[0].toUpperCase() + item.slice(1)}</option>)}</select></label>
              <label><span className="sr-only">Filter purchase type</span><select value={purchaseType} onChange={(event) => setPurchaseType(event.target.value)} className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-cyan-500"><option value="">All purchases</option><option value="first">First purchase</option><option value="repeat">Repeat purchase</option></select></label>
              <div className="flex gap-2"><label className="min-w-0 flex-1"><span className="sr-only">From date</span><input aria-label="From date" type="date" value={from} onChange={(event) => setFrom(event.target.value)} className="w-full min-w-0 rounded-lg border border-slate-200 px-2 py-2.5 text-xs outline-none focus:border-cyan-500" /></label><label className="min-w-0 flex-1"><span className="sr-only">To date</span><input aria-label="To date" type="date" value={to} onChange={(event) => setTo(event.target.value)} className="w-full min-w-0 rounded-lg border border-slate-200 px-2 py-2.5 text-xs outline-none focus:border-cyan-500" /></label></div>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1120px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500"><tr><th className="px-5 py-3 font-semibold">Commission / order</th><th className="px-4 py-3 font-semibold">Merchant</th><th className="px-4 py-3 font-semibold">Purchase date</th><th className="px-4 py-3 font-semibold">Purchase type</th><th className="px-4 py-3 text-right font-semibold">Rate</th><th className="px-4 py-3 text-right font-semibold">Pool</th><th className="px-4 py-3 text-right font-semibold">Your share</th><th className="px-4 py-3 text-right font-semibold">Dvepo share</th><th className="px-5 py-3 font-semibold">Status</th></tr></thead>
              <tbody className="divide-y divide-slate-100">{rows.map((item) => <tr key={item.id} className="align-top hover:bg-slate-50/70"><td className="px-5 py-4"><p className="font-semibold text-slate-800">{item.id}</p><p className="mt-1 text-xs text-slate-500">Order {item.orderId}</p>{item.adjustmentOf && <p className="mt-1 text-xs text-rose-600">Adjustment of {item.adjustmentOf}</p>}</td><td className="px-4 py-4"><p className="font-medium">{item.merchantName}</p><p className="mt-1 text-xs text-slate-500">{item.merchantPlan} plan</p></td><td className="whitespace-nowrap px-4 py-4 text-slate-600">{date(item.purchaseAt)}</td><td className="px-4 py-4 capitalize text-slate-600">{item.purchaseType} purchase</td><td className="px-4 py-4 text-right tabular-nums">{(item.commissionRate * 100).toLocaleString("en-KE")} %</td><td className="whitespace-nowrap px-4 py-4 text-right tabular-nums">{money(item.commissionPoolKsh)}</td><td className="whitespace-nowrap px-4 py-4 text-right font-semibold tabular-nums">{money(item.affiliateAllocationKsh)}</td><td className="whitespace-nowrap px-4 py-4 text-right tabular-nums">{money(item.dvepoShareKsh)}</td><td className="px-5 py-4"><span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${badgeStyle[item.status]}`}>{item.status}</span>{item.status === "pending" && <p className="mt-1 max-w-32 text-[11px] leading-4 text-slate-500">Waiting for customer and merchant</p>}{item.status === "disputed" && <p className="mt-1 max-w-36 text-[11px] leading-4 text-violet-700">Frozen while under review</p>}{item.reversalReason && <p className="mt-1 max-w-40 text-[11px] leading-4 text-rose-700">{item.reversalReason}</p>}</td></tr>)}</tbody>
            </table>
            {rows.length === 0 && <div className="px-6 py-14 text-center"><div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-xl text-slate-500" aria-hidden="true">⌕</div><h4 className="mt-3 font-semibold text-slate-800">No commissions found</h4><p className="mt-1 text-sm text-slate-500">Try changing your search or filters.</p></div>}
          </div>
          <div className="border-t border-slate-100 bg-slate-50/70 px-5 py-3 text-xs leading-5 text-slate-500">A commission becomes payable when both the customer and merchant confirm fulfilment. Disputes freeze affected commissions until resolution. Adjustments remain in the ledger history.</div>
        </section>
        <section className="mt-5 grid grid-cols-1 gap-5 xl:grid-cols-2"><div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"><div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="font-bold">Refund and reversal adjustments</h3><p className="mt-1 text-sm text-slate-500">Adjustments are retained as separate ledger events.</p></div><span className="text-xs text-slate-500">{adjustments.length} events</span></div><div className="mt-4 divide-y divide-slate-100">{adjustments.map((item) => <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><div><p className="text-sm font-semibold text-slate-800">{item.id} <span className="font-normal text-slate-500">· {item.commissionId}</span></p><p className="mt-1 text-xs text-slate-500">{item.note}</p></div><div className="text-right"><p className="text-sm font-semibold text-rose-700">−{money(item.amountKsh)}</p><p className="mt-1 text-xs text-slate-400">{date(item.occurredAt)}</p></div></div>)}</div></div><div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"><h3 className="font-bold">Payout history</h3><p className="mt-1 text-sm text-slate-500">Completed payouts to this affiliate.</p><div className="mt-4 divide-y divide-slate-100">{payouts.map((item) => <div key={item.id} className="flex items-center justify-between gap-3 py-3"><div><p className="text-sm font-semibold text-slate-800">{item.id}</p><p className="mt-1 text-xs text-slate-500">{date(item.paidAt)} · {item.commissionIds.length} commission(s)</p></div><p className="text-sm font-semibold text-slate-900">{money(item.amountKsh)}</p></div>)}</div></div></section>
        <footer className="mt-7 flex flex-col gap-1 border-t border-slate-200 py-5 text-xs text-slate-500 sm:flex-row sm:justify-between"><p>Dvepo Affiliate Portal</p><p>Illustrative mock ledger · No commission API is connected</p></footer>
      </main>
    </div>
  </div>;
}
