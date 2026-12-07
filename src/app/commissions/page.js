"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Header from "../components/layout/Header";
import Sidebar from "../components/layout/Sidebar";
import { useAffiliateAuth } from "../context/AffiliateAuthContext";
import { createPayoutIdempotencyKey, formatFinancialAmount, getAffiliateFinancials, requestAffiliatePayout } from "../services/commissionService";

const summaryFields = [
  { key: "pendingKsh", label: "Pending" },
  { key: "availableKsh", label: "Available" },
  { key: "payoutPendingKsh", label: "Payout pending" },
  { key: "paidKsh", label: "Paid" },
  { key: "refundedKsh", label: "Refunded" },
  { key: "recoveryBalanceKsh", label: "Recovery balance" },
];

function formatDate(value) {
  if (!value) return "—";
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime())
    ? "—"
    : parsed.toLocaleDateString("en-KE", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

function recordId(record) {
  const value = record?._id ?? record?.id;
  return value == null ? "—" : String(value);
}

function statusStyle(status) {
  const styles = {
    pending: "bg-amber-50 text-amber-700",
    available: "bg-emerald-50 text-emerald-700",
    payout_pending: "bg-sky-50 text-sky-700",
    approved: "bg-cyan-50 text-cyan-800",
    paid: "bg-cyan-50 text-cyan-800",
    rejected: "bg-rose-50 text-rose-700",
    adjusted: "bg-violet-50 text-violet-700",
    void: "bg-slate-100 text-slate-600",
  };
  return styles[status] || "bg-slate-100 text-slate-600";
}

function Status({ value }) {
  if (typeof value !== "string" || !value) return <span>—</span>;
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${statusStyle(value)}`}>{value.replaceAll("_", " ")}</span>;
}

function FinancialSection({ title, description, emptyMessage, isEmpty, children }) {
  return (
    <section className="mt-7 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="border-b border-slate-100 p-5 sm:p-6">
        <h3 className="font-bold text-slate-900">{title}</h3>
        <p className="mt-1 text-sm text-slate-500">{description}</p>
      </div>
      {isEmpty ? <p className="px-6 py-10 text-center text-sm text-slate-500">{emptyMessage}</p> : children}
    </section>
  );
}

export default function CommissionsPage() {
  const { logout } = useAffiliateAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [financials, setFinancials] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retryCount, setRetryCount] = useState(0);
  const [payoutAmount, setPayoutAmount] = useState("");
  const [payoutSubmitting, setPayoutSubmitting] = useState(false);
  const [payoutRetryPending, setPayoutRetryPending] = useState(false);
  const [payoutError, setPayoutError] = useState("");
  const [payoutConfirmation, setPayoutConfirmation] = useState(null);
  const payoutSubmittingRef = useRef(false);
  const pendingPayoutRef = useRef(null);

  const loadFinancials = useCallback(async (signal) => {
    setLoading(true);
    setError("");
    try {
      const result = await getAffiliateFinancials({ signal });
      if (!signal.aborted) setFinancials(result);
    } catch (reason) {
      if (signal.aborted) return;
      setError(reason?.message || "Financial data could not be loaded.");
      if (reason?.status === 401) void logout().catch(() => {});
    } finally {
      if (!signal.aborted) setLoading(false);
    }
  }, [logout]);

  async function submitPayout(event) {
    event.preventDefault();
    if (payoutSubmittingRef.current) return;
    const amountKsh = Number(payoutAmount);
    if (!Number.isSafeInteger(amountKsh) || amountKsh < 1) {
      setPayoutError("Enter a positive whole-KSh amount.");
      return;
    }
    if (pendingPayoutRef.current && pendingPayoutRef.current.amountKsh !== amountKsh) {
      setPayoutError("Retry the previous request with the same amount before starting another payout request.");
      return;
    }

    const attempt = pendingPayoutRef.current || { amountKsh, key: createPayoutIdempotencyKey() };
    pendingPayoutRef.current = attempt;
    setPayoutRetryPending(true);
    payoutSubmittingRef.current = true;
    setPayoutSubmitting(true);
    setPayoutError("");
    setPayoutConfirmation(null);
    try {
      const payout = await requestAffiliatePayout(attempt.amountKsh, attempt.key);
      pendingPayoutRef.current = null;
      setPayoutRetryPending(false);
      setPayoutAmount("");
      setPayoutConfirmation(payout);
      setRetryCount((count) => count + 1);
    } catch (reason) {
      setPayoutError(reason?.message || "The payout request could not be completed.");
      if (reason?.status === 401) void logout().catch(() => {});
      // A 4xx response confirms the request was rejected. Keep the same key after
      // network errors and 5xx responses because the server may have accepted it.
      if (reason?.status >= 400 && reason.status < 500) {
        pendingPayoutRef.current = null;
        setPayoutRetryPending(false);
      }
    } finally {
      payoutSubmittingRef.current = false;
      setPayoutSubmitting(false);
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => void loadFinancials(controller.signal), 0);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [loadFinancials, retryCount]);

  const earnings = financials?.earnings ?? [];
  const payouts = financials?.payouts ?? [];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Sidebar mobileOpen={mobileOpen} onClose={() => setMobileOpen(false)} />
      <div className="min-h-screen lg:pl-64">
        <Header title="Commissions" onMenuClick={() => setMobileOpen(true)} />
        <main className="mx-auto max-w-[1600px] p-4 sm:p-6 lg:p-8">
          <section className="mb-7">
            <p className="text-sm font-medium text-cyan-700">Earnings overview</p>
            <h2 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">Your commissions</h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">Financial balances, earnings, and payout records from your affiliate account.</p>
          </section>

          {loading && !financials && <p className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600" role="status">Loading your financial data…</p>}
          {loading && financials && <p className="mb-4 text-sm text-slate-500" role="status">Refreshing financial data…</p>}

          {!loading && error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-800" role="alert">
              <p>{error}</p>
              <button type="button" onClick={() => setRetryCount((count) => count + 1)} className="mt-3 rounded-lg border border-rose-300 px-3 py-2 font-semibold hover:bg-rose-100">Retry</button>
            </div>
          )}

          {financials && <>
            <section aria-label="Financial summary" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {summaryFields.map(({ key, label }) => (
                <article key={key} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                  <p className="text-sm font-medium text-slate-500">{label}</p>
                  <p className="mt-3 text-2xl font-bold tracking-tight text-slate-900">{formatFinancialAmount(financials.summary[key])}</p>
                </article>
              ))}
            </section>

            <section className="mt-7 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <h3 className="font-bold text-slate-900">Request a payout</h3>
              <p className="mt-1 text-sm text-slate-500">Enter a whole-KSh amount. The backend checks your available balance and payout eligibility.</p>
              <form onSubmit={submitPayout} className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
                <label className="block max-w-sm flex-1 text-sm font-medium text-slate-700" htmlFor="payout-amount">
                  Amount (KSh)
                  <input id="payout-amount" type="number" min="1" step="1" inputMode="numeric" value={payoutAmount} disabled={payoutSubmitting || payoutRetryPending} onChange={(event) => { setPayoutAmount(event.target.value); setPayoutError(""); setPayoutConfirmation(null); }} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100 disabled:bg-slate-100" />
                </label>
                <button type="submit" disabled={payoutSubmitting} className="min-h-11 rounded-lg bg-cyan-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-cyan-700 disabled:cursor-wait disabled:opacity-60">{payoutSubmitting ? "Submitting…" : payoutRetryPending ? "Retry same request" : "Request payout"}</button>
              </form>
              {payoutError && <p className="mt-3 text-sm text-rose-700" role="alert">{payoutError}</p>}
              {payoutConfirmation && <p className="mt-3 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800" role="status">Payout request received: {formatFinancialAmount(payoutConfirmation.amountKsh)} · Status: {payoutConfirmation.status}</p>}
            </section>

            <FinancialSection title="Earnings" description="Earning records returned by the affiliate financial account." isEmpty={earnings.length === 0} emptyMessage="No earnings records are available yet.">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[1050px] text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500"><tr>
                    <th className="px-5 py-3 font-semibold">Record</th><th className="px-4 py-3 font-semibold">Date</th><th className="px-4 py-3 text-right font-semibold">Gross</th><th className="px-4 py-3 text-right font-semibold">Payable</th><th className="px-4 py-3 text-right font-semibold">Available</th><th className="px-4 py-3 text-right font-semibold">Payout pending</th><th className="px-4 py-3 text-right font-semibold">Paid</th><th className="px-4 py-3 text-right font-semibold">Refunded</th><th className="px-5 py-3 font-semibold">Status</th>
                  </tr></thead>
                  <tbody className="divide-y divide-slate-100">{earnings.map((earning, index) => (
                    <tr key={recordId(earning) === "—" ? `earning-${index}` : recordId(earning)}>
                      <td className="px-5 py-4 font-medium text-slate-800">{recordId(earning)}</td>
                      <td className="whitespace-nowrap px-4 py-4 text-slate-600">{formatDate(earning?.createdAt)}</td>
                      <td className="whitespace-nowrap px-4 py-4 text-right">{formatFinancialAmount(earning?.grossAmountKsh)}</td>
                      <td className="whitespace-nowrap px-4 py-4 text-right">{formatFinancialAmount(earning?.payableAmountKsh)}</td>
                      <td className="whitespace-nowrap px-4 py-4 text-right">{formatFinancialAmount(earning?.availableAmountKsh)}</td>
                      <td className="whitespace-nowrap px-4 py-4 text-right">{formatFinancialAmount(earning?.reservedAmountKsh)}</td>
                      <td className="whitespace-nowrap px-4 py-4 text-right">{formatFinancialAmount(earning?.paidAmountKsh)}</td>
                      <td className="whitespace-nowrap px-4 py-4 text-right">{formatFinancialAmount(earning?.refundAmountKsh)}</td>
                      <td className="px-5 py-4"><Status value={earning?.status} /></td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            </FinancialSection>

            <FinancialSection title="Payout history" description="Payout requests and their backend-reported status." isEmpty={payouts.length === 0} emptyMessage="No payout records are available yet.">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[650px] text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500"><tr>
                    <th className="px-5 py-3 font-semibold">Payout</th><th className="px-4 py-3 font-semibold">Date</th><th className="px-4 py-3 text-right font-semibold">Amount</th><th className="px-4 py-3 font-semibold">Status</th><th className="px-5 py-3 font-semibold">Payment reference</th>
                  </tr></thead>
                  <tbody className="divide-y divide-slate-100">{payouts.map((payout, index) => (
                    <tr key={recordId(payout) === "—" ? `payout-${index}` : recordId(payout)}>
                      <td className="px-5 py-4 font-medium text-slate-800">{recordId(payout)}</td>
                      <td className="whitespace-nowrap px-4 py-4 text-slate-600">{formatDate(payout?.createdAt)}</td>
                      <td className="whitespace-nowrap px-4 py-4 text-right font-semibold">{formatFinancialAmount(payout?.amountKsh)}</td>
                      <td className="px-4 py-4"><Status value={payout?.status} /></td>
                      <td className="px-5 py-4 text-slate-600">{typeof payout?.paymentReference === "string" && payout.paymentReference ? payout.paymentReference : "—"}</td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            </FinancialSection>
          </>}
        </main>
      </div>
    </div>
  );
}
