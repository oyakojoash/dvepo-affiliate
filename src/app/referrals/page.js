"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import Header from "../components/layout/Header";
import Sidebar from "../components/layout/Sidebar";
import { useAffiliateAuth } from "../context/AffiliateAuthContext";
import { getAffiliateFinancials, formatFinancialAmount } from "../services/commissionService";
import { buildReferralAnalytics } from "../services/referralAnalyticsService";
import { getPromotions } from "../services/promotionService";
import { createProductReferral, createRecruitmentReferral } from "../services/referralService";
import { copyProductReferralLink } from "../utils/referralLink";

function asId(value) {
  return typeof value === "string" ? value : value && typeof value.toString === "function" ? value.toString() : "";
}

function reportingDate(value, endOfDay = false) {
  if (!value) return undefined;
  const date = new Date(`${value}T${endOfDay ? "23:59:59.999" : "00:00:00.000"}Z`);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}

function Metric({ label, value, note }) {
  return <div className="rounded-lg border border-slate-100 bg-slate-50 p-4">
    <p className="text-xs font-medium text-slate-500">{label}</p>
    <p className="mt-1 text-lg font-bold text-slate-900">{value}</p>
    {note && <p className="mt-1 text-xs text-slate-500">{note}</p>}
  </div>;
}

function ReferralAnalyticsCard({ row }) {
  return <article className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h4 className="font-semibold text-slate-900">{row.productName}</h4>
        <p className="mt-1 break-all font-mono text-xs text-slate-500">Referral ID: {row.referralId || "Unavailable"}</p>
      </div>
      {row.unmatched && <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800">Unmatched</span>}
    </div>
    <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-3">
      <Metric label="Commission-bearing orders" value={row.commissionBearingOrderCount} note="Distinct non-void orders" />
      <Metric label="Payment-confirmed orders" value={row.paymentConfirmedOrderCount} note="Distinct orders with availableAt" />
      <Metric label="Gross affiliate commission" value={formatFinancialAmount(row.grossAffiliateCommissionKsh)} />
      <Metric label="Refund deductions" value={formatFinancialAmount(row.refundDeductionsKsh)} />
      <Metric label="Payable earnings" value={formatFinancialAmount(row.payableEarningsKsh)} note="Backend payable amount; status is shown below" />
      <Metric label="Earning status" value={row.earningStatuses.length ? row.earningStatuses.map((status) => status.replaceAll("_", " ")).join(", ") : "No earnings"} />
    </div>
    <p className="mt-3 text-xs text-slate-500">Gross and refund amounts come from earning records; gross includes records later marked void. Void earnings are excluded from order counts and payable earnings, and a void does not identify why an order was voided.</p>
  </article>;
}

export default function ReferralsPage() {
  const { affiliate, logout } = useAffiliateAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [memberships, setMemberships] = useState([]);
  const [productReferrals, setProductReferrals] = useState({});
  const [codeErrors, setCodeErrors] = useState({});
  const [financials, setFinancials] = useState(null);
  const [recruitmentReferral, setRecruitmentReferral] = useState(null);
  const [membershipLoading, setMembershipLoading] = useState(true);
  const [financialLoading, setFinancialLoading] = useState(true);
  const [membershipError, setMembershipError] = useState("");
  const [financialError, setFinancialError] = useState("");
  const [actionError, setActionError] = useState("");
  const [message, setMessage] = useState("");
  const [membershipRetry, setMembershipRetry] = useState(0);
  const [financialRetry, setFinancialRetry] = useState(0);
  const [creatingPromotionId, setCreatingPromotionId] = useState(null);
  const [creatingRecruitment, setCreatingRecruitment] = useState(false);
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [appliedRange, setAppliedRange] = useState({ from: "", to: "" });
  const [dateError, setDateError] = useState("");
  const codeCache = useRef(new Map());

  const handleUnauthorized = useCallback((reason) => {
    if (reason?.status === 401) void logout().catch(() => {});
  }, [logout]);

  const ensureProductReferral = useCallback(async (membership) => {
    const membershipId = asId(membership?.id);
    if (!membershipId || membership.status !== "active") return null;
    const cached = codeCache.current.get(membershipId);
    if (cached) return cached;

    setCreatingPromotionId(membershipId);
    try {
      const referral = await createProductReferral(membershipId);
      if (referral.promotionId !== membershipId || (membership.product?.id && referral.productId !== asId(membership.product.id))) {
        throw new Error("The referral response did not match this promotion.");
      }
      codeCache.current.set(membershipId, referral);
      setProductReferrals((current) => ({ ...current, [membershipId]: referral }));
      setCodeErrors((current) => ({ ...current, [membershipId]: "" }));
      return referral;
    } catch (reason) {
      setCodeErrors((current) => ({ ...current, [membershipId]: reason?.message || "Referral code could not be retrieved." }));
      handleUnauthorized(reason);
      return null;
    } finally {
      setCreatingPromotionId((current) => current === membershipId ? null : current);
    }
  }, [handleUnauthorized]);

  useEffect(() => {
    if (!affiliate) return undefined;
    const controller = new AbortController();
    let active = true;
    getPromotions({ signal: controller.signal })
      .then(async (items) => {
        if (!active) return;
        setMemberships(items);
        await Promise.all(items
          .filter((item) => item.status === "active")
          .map((item) => ensureProductReferral(item)));
      })
      .catch((reason) => {
        if (!active || controller.signal.aborted) return;
        setMembershipError(reason?.message || "Your promotions could not be loaded.");
        handleUnauthorized(reason);
      })
      .finally(() => { if (active && !controller.signal.aborted) setMembershipLoading(false); });
    return () => { active = false; controller.abort(); };
  }, [affiliate, ensureProductReferral, handleUnauthorized, membershipRetry]);

  useEffect(() => {
    if (!affiliate) return undefined;
    const controller = new AbortController();
    let active = true;
    getAffiliateFinancials({
      signal: controller.signal,
      from: reportingDate(appliedRange.from),
      to: reportingDate(appliedRange.to, true),
    })
      .then((result) => { if (active) setFinancials(result); })
      .catch((reason) => {
        if (!active || controller.signal.aborted) return;
        setFinancialError(reason?.message || "Referral earnings could not be loaded.");
        handleUnauthorized(reason);
      })
      .finally(() => { if (active && !controller.signal.aborted) setFinancialLoading(false); });
    return () => { active = false; controller.abort(); };
  }, [affiliate, appliedRange, financialRetry, handleUnauthorized]);

  const analytics = useMemo(() => buildReferralAnalytics(
    memberships,
    Object.values(productReferrals),
    financials?.earnings || [],
  ), [memberships, productReferrals, financials]);

  function applyDateFilter(event) {
    event.preventDefault();
    if (fromDate && toDate && fromDate > toDate) {
      setDateError("The start date must be on or before the end date.");
      return;
    }
    setDateError("");
    setFinancialLoading(true);
    setFinancialError("");
    setAppliedRange({ from: fromDate, to: toDate });
  }

  async function copyCode(code, productReferral = true) {
    try {
      if (productReferral) await copyProductReferralLink(code);
      else await navigator.clipboard.writeText(code);
      setMessage(productReferral ? "Referral link copied." : "Recruitment referral code copied.");
      setActionError("");
    } catch {
      setActionError(productReferral ? "Could not copy the referral link. Please try again." : "Could not copy the code. Please try again.");
    }
  }

  async function handleRecruitmentReferral() {
    if (creatingRecruitment) return;
    setCreatingRecruitment(true);
    setActionError("");
    setMessage("");
    try {
      setRecruitmentReferral(await createRecruitmentReferral());
      setMessage("Recruitment referral code is ready. Recruitment performance tracking is not supported by the backend.");
    } catch (reason) {
      setActionError(reason?.message || "The recruitment referral code could not be retrieved.");
      handleUnauthorized(reason);
    } finally {
      setCreatingRecruitment(false);
    }
  }

  const activeMemberships = memberships.filter((item) => item.status === "active");

  return <div className="min-h-screen bg-slate-50 text-slate-900">
    <Sidebar mobileOpen={mobileOpen} onClose={() => setMobileOpen(false)} />
    <div className="min-h-screen lg:pl-64">
      <Header title="Referrals & Sales" onMenuClick={() => setMobileOpen(true)} />
      <main className="mx-auto max-w-6xl p-4 sm:p-6 lg:p-8">
        <section className="mb-7">
          <p className="text-sm font-medium text-cyan-700">Affiliate workspace</p>
          <h2 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">Product referral performance</h2>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-500">Counts use distinct order IDs from your earning records. Payment confirmation uses the backend&apos;s availableAt value. Clicks, attributed customer counts, and conversion rates are not available from the current API.</p>
        </section>

        {message && <p role="status" className="mb-4 rounded-lg border border-cyan-200 bg-cyan-50 p-3 text-sm text-cyan-900">{message}</p>}
        {actionError && <p role="alert" className="mb-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{actionError}</p>}

        {financialLoading && <p role="status" className="mb-6 rounded-lg border border-slate-200 bg-white p-4 text-sm text-slate-500">Loading referral totals…</p>}
        {!financialLoading && !financialError && <section aria-label="Product referral totals" className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Metric label="Commission-bearing orders" value={analytics.totals.commissionBearingOrderCount} note="Distinct, non-void order IDs" />
          <Metric label="Payment-confirmed orders" value={analytics.totals.paymentConfirmedOrderCount} note="Distinct orders with availableAt" />
          <Metric label="Pending earnings" value={formatFinancialAmount(financials?.summary?.pendingKsh)} />
          <Metric label="Available earnings" value={formatFinancialAmount(financials?.summary?.availableKsh)} />
          <Metric label="Payout-reserved earnings" value={formatFinancialAmount(financials?.summary?.payoutPendingKsh)} />
          <Metric label="Paid earnings" value={formatFinancialAmount(financials?.summary?.paidKsh)} />
          <Metric label="Refund deductions" value={formatFinancialAmount(financials?.summary?.refundedKsh)} />
          <Metric label="Recovered from earnings" value={formatFinancialAmount(financials?.summary?.recoveredKsh)} />
          <Metric label="Outstanding recovery balance" value={formatFinancialAmount(financials?.summary?.recoveryBalanceKsh)} note="Current balance; not date-filtered" />
        </section>}

        <section className="mb-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div><h3 className="font-bold">Product referral codes</h3><p className="mt-1 text-sm text-slate-500">Codes are retrieved only for active promotions you joined. The backend endpoint is idempotent.</p></div>
            {membershipError && <button type="button" onClick={() => { setMembershipLoading(true); setMembershipError(""); setMembershipRetry((count) => count + 1); }} className="min-h-10 rounded-lg border border-rose-300 px-3 py-2 text-sm font-semibold text-rose-800 hover:bg-rose-50">Retry promotions</button>}
          </div>
          {membershipLoading ? <p role="status" className="py-7 text-center text-sm text-slate-500">Loading joined promotions and referral codes…</p> : membershipError ? (
            <p role="alert" className="mt-4 rounded-lg bg-rose-50 p-4 text-sm text-rose-800">{membershipError}</p>
          ) : activeMemberships.length === 0 ? (
            <div className="mt-4 rounded-lg border border-dashed border-slate-300 p-7 text-center">
              <p className="text-sm text-slate-600">Join an eligible product promotion before creating its referral code.</p>
              <Link href="/promotions" className="mt-3 inline-flex rounded-lg bg-cyan-600 px-4 py-2 text-sm font-semibold text-white hover:bg-cyan-700">Browse promotions</Link>
            </div>
          ) : <div className="mt-4 grid gap-3 md:grid-cols-2">
            {activeMemberships.map((membership) => {
              const referral = productReferrals[membership.id];
              return <article key={membership.id} className="flex min-w-0 flex-col justify-between gap-3 rounded-lg border border-slate-100 bg-slate-50 p-4">
                <div className="min-w-0">
                  <h4 className="truncate font-semibold">{membership.product?.name || "Joined product"}</h4>
                  {membership.product && <p className="mt-1 text-xs text-slate-500">{membership.product.merchant?.storeName || membership.product.merchant?.name || "Store unavailable"}</p>}
                  {referral ? <p className="mt-3 break-all font-mono text-sm text-cyan-800">{referral.referralCode} <span className="font-sans text-xs text-slate-500">· {referral.status}</span></p> : <p className="mt-3 text-sm text-slate-500">{creatingPromotionId === membership.id ? "Retrieving code…" : codeErrors[membership.id] || "Referral code unavailable."}</p>}
                </div>
                {referral ? <button type="button" onClick={() => copyCode(referral.referralCode)} className="min-h-10 self-start rounded-lg border border-cyan-200 bg-white px-3 py-2 text-sm font-semibold text-cyan-800 hover:bg-cyan-50">Copy referral link</button> : <button type="button" disabled={creatingPromotionId !== null} onClick={() => void ensureProductReferral(membership)} className="min-h-10 self-start rounded-lg border border-cyan-200 bg-white px-3 py-2 text-sm font-semibold text-cyan-800 hover:bg-cyan-50 disabled:cursor-wait disabled:opacity-60">{creatingPromotionId === membership.id ? "Retrieving…" : "Retry code"}</button>}
              </article>;
            })}
          </div>}
        </section>

        <section aria-labelledby="referral-analytics-title" className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
            <div><h3 id="referral-analytics-title" className="font-bold">Earnings by product referral</h3><p className="mt-1 text-sm text-slate-500">Financial values and statuses come from the affiliate financial endpoint. Void records are not counted as successful orders.</p></div>
            <form onSubmit={applyDateFilter} className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_1fr_auto]">
              <label className="text-xs font-medium text-slate-600">From<input type="date" value={fromDate} onChange={(event) => setFromDate(event.target.value)} className="mt-1 block min-h-10 w-full rounded-lg border border-slate-300 px-3 text-sm" /></label>
              <label className="text-xs font-medium text-slate-600">To<input type="date" value={toDate} onChange={(event) => setToDate(event.target.value)} className="mt-1 block min-h-10 w-full rounded-lg border border-slate-300 px-3 text-sm" /></label>
              <button type="submit" className="min-h-10 self-end rounded-lg bg-cyan-600 px-4 py-2 text-sm font-semibold text-white hover:bg-cyan-700">Apply dates</button>
            </form>
          </div>
          <p className="mt-2 text-xs text-slate-500">Date filters apply to earning creation dates, as supported by the backend endpoint.</p>
          {dateError && <p role="alert" className="mt-3 text-sm text-rose-700">{dateError}</p>}
          {financialLoading && <p role="status" className="py-6 text-sm text-slate-500">Loading referral earnings…</p>}
          {!financialLoading && financialError && <div role="alert" className="mt-4 rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"><p>{financialError}</p><button type="button" onClick={() => { setFinancialLoading(true); setFinancialError(""); setFinancialRetry((count) => count + 1); }} className="mt-3 rounded-lg border border-rose-300 px-3 py-2 font-semibold hover:bg-rose-100">Retry earnings</button></div>}
          {!financialLoading && !financialError && analytics.rows.length === 0 && <p className="py-8 text-center text-sm text-slate-500">No joined product referrals or earning records are available for this period.</p>}
          {!financialLoading && !financialError && analytics.rows.length > 0 && <div className="mt-4 space-y-3">
            {analytics.rows.map((row) => <ReferralAnalyticsCard key={row.key} row={row} />)}
            {financials?.earnings?.length === 0 && <p className="rounded-lg border border-dashed border-slate-300 p-5 text-center text-sm text-slate-500">No commission-bearing earning records are available for this period.</p>}
          </div>}
        </section>

        <section aria-labelledby="recruitment-referral-title" className="mt-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 id="recruitment-referral-title" className="font-bold">Recruitment referral</h3>
              <p className="mt-1 text-sm text-slate-500">Recruitment performance tracking is not supported by the existing backend. No recruitment statistics or conversion rates are available.</p>
              {recruitmentReferral && <p className="mt-2 break-all font-mono text-sm text-violet-800">{recruitmentReferral.referralCode} · {recruitmentReferral.status}</p>}
            </div>
            {!recruitmentReferral && <button type="button" disabled={creatingRecruitment} onClick={handleRecruitmentReferral} className="min-h-10 shrink-0 rounded-lg border border-violet-200 bg-violet-50 px-4 py-2 text-sm font-semibold text-violet-800 hover:bg-violet-100 disabled:cursor-wait disabled:opacity-60">{creatingRecruitment ? "Retrieving…" : "Create or retrieve code"}</button>}
            {recruitmentReferral && <button type="button" onClick={() => copyCode(recruitmentReferral.referralCode, false)} className="min-h-10 shrink-0 rounded-lg border border-violet-200 bg-violet-50 px-4 py-2 text-sm font-semibold text-violet-800 hover:bg-violet-100">Copy code</button>}
          </div>
        </section>
      </main>
    </div>
  </div>;
}
