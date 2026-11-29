"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import Header from "../components/layout/Header";
import Sidebar from "../components/layout/Sidebar";
import { useAffiliateAuth } from "../context/AffiliateAuthContext";
import { getPromotions } from "../services/promotionService";
import { createProductReferral, createRecruitmentReferral } from "../services/referralService";

export default function ReferralsPage() {
  const { affiliate, logout } = useAffiliateAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [memberships, setMemberships] = useState([]);
  const [productReferrals, setProductReferrals] = useState({});
  const [recruitmentReferral, setRecruitmentReferral] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [message, setMessage] = useState("");
  const [retryCount, setRetryCount] = useState(0);
  const [creatingPromotionId, setCreatingPromotionId] = useState(null);
  const [creatingRecruitment, setCreatingRecruitment] = useState(false);

  useEffect(() => {
    if (!affiliate) return undefined;
    const controller = new AbortController();
    let active = true;
    getPromotions({ signal: controller.signal })
      .then((items) => { if (active) setMemberships(items); })
      .catch((reason) => {
        if (!active || controller.signal.aborted) return;
        setError(reason.message || "Your promotions could not be loaded.");
        if (reason.status === 401) void logout().catch(() => {});
      })
      .finally(() => { if (active && !controller.signal.aborted) setLoading(false); });
    return () => { active = false; controller.abort(); };
  }, [affiliate, logout, retryCount]);

  const handleUnauthorized = useCallback((reason) => {
    if (reason.status === 401) void logout().catch(() => {});
  }, [logout]);

  async function handleProductReferral(membership) {
    if (creatingPromotionId || membership.status !== "active") return;
    setCreatingPromotionId(membership.id);
    setActionError("");
    setMessage("");
    try {
      const referral = await createProductReferral(membership.id);
      setProductReferrals((current) => ({ ...current, [membership.id]: referral }));
      setMessage("Product referral code is ready. Referral links and click reporting are not available yet.");
    } catch (reason) {
      setActionError(reason.message || "The product referral code could not be created.");
      handleUnauthorized(reason);
    } finally {
      setCreatingPromotionId(null);
    }
  }

  async function handleRecruitmentReferral() {
    if (creatingRecruitment) return;
    setCreatingRecruitment(true);
    setActionError("");
    setMessage("");
    try {
      const referral = await createRecruitmentReferral();
      setRecruitmentReferral(referral);
      setMessage("Recruitment referral code is ready. It is separate from product referrals.");
    } catch (reason) {
      setActionError(reason.message || "The recruitment referral code could not be created.");
      handleUnauthorized(reason);
    } finally {
      setCreatingRecruitment(false);
    }
  }

  const activeMemberships = memberships.filter((item) => item.status === "active" && item.product);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Sidebar mobileOpen={mobileOpen} onClose={() => setMobileOpen(false)} />
      <div className="min-h-screen lg:pl-64">
        <Header title="Referrals" onMenuClick={() => setMobileOpen(true)} />
        <main className="mx-auto max-w-5xl p-4 sm:p-6 lg:p-8">
          <section className="mb-7">
            <p className="text-sm font-medium text-cyan-700">Affiliate workspace</p>
            <h2 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">Referral codes</h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">Create or retrieve codes for your active promotions. Product and recruitment referrals use separate backend routes.</p>
          </section>

          {message && <p role="status" className="mb-4 rounded-lg border border-cyan-200 bg-cyan-50 p-3 text-sm text-cyan-900">{message}</p>}
          {actionError && <p role="alert" className="mb-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{actionError}</p>}

          <section aria-labelledby="product-referrals-title" className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="mb-5">
              <h3 id="product-referrals-title" className="font-bold">Product referrals</h3>
              <p className="mt-1 text-sm text-slate-500">Codes are created for active promotions only. The backend has no referral history or reporting endpoint, so use “Create / retrieve” to get the code for a promotion again.</p>
            </div>
            {loading ? <p role="status" className="py-8 text-center text-sm text-slate-500">Loading your promotions…</p> : error ? (
              <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
                <p>{error}</p>
                <button type="button" onClick={() => { setError(""); setLoading(true); setRetryCount((count) => count + 1); }} className="mt-3 rounded-lg border border-rose-300 px-3 py-2 font-semibold hover:bg-rose-100">Try again</button>
              </div>
            ) : activeMemberships.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-300 p-8 text-center">
                <p className="text-sm text-slate-600">No active promotions are available for product referral creation.</p>
                <Link href="/promotions" className="mt-3 inline-flex rounded-lg bg-cyan-600 px-4 py-2 text-sm font-semibold text-white hover:bg-cyan-700">Browse promotions</Link>
              </div>
            ) : (
              <div className="space-y-3">
                {activeMemberships.map((membership) => {
                  const referral = productReferrals[membership.id];
                  return <article key={membership.id} className="flex flex-col gap-4 rounded-lg border border-slate-100 bg-slate-50 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <h4 className="truncate font-semibold">{membership.product.name}</h4>
                      <p className="mt-1 text-sm text-slate-500">{membership.product.merchant?.storeName || membership.product.merchant?.name || "Store unavailable"}</p>
                      {referral && <p className="mt-2 break-all font-mono text-sm text-cyan-800" aria-live="polite">{referral.referralCode} <span className="font-sans text-xs text-slate-500">({referral.status})</span></p>}
                    </div>
                    <button type="button" disabled={creatingPromotionId !== null} onClick={() => handleProductReferral(membership)} className="shrink-0 rounded-lg bg-cyan-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-cyan-700 disabled:cursor-wait disabled:opacity-60">
                      {creatingPromotionId === membership.id ? "Working…" : referral ? "Create / retrieve again" : "Create / retrieve code"}
                    </button>
                  </article>;
                })}
              </div>
            )}
          </section>

          <section aria-labelledby="recruitment-referral-title" className="mt-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 id="recruitment-referral-title" className="font-bold">Recruitment referral</h3>
                <p className="mt-1 text-sm text-slate-500">This creates or retrieves your separate recruitment referral code. No recruitment tracking or rewards are provided here.</p>
                {recruitmentReferral && <p className="mt-2 break-all font-mono text-sm text-violet-800" aria-live="polite">{recruitmentReferral.referralCode} <span className="font-sans text-xs text-slate-500">({recruitmentReferral.status})</span></p>}
              </div>
              <button type="button" disabled={creatingRecruitment} onClick={handleRecruitmentReferral} className="shrink-0 rounded-lg border border-violet-200 bg-violet-50 px-4 py-2.5 text-sm font-semibold text-violet-800 hover:bg-violet-100 disabled:cursor-wait disabled:opacity-60">
                {creatingRecruitment ? "Working…" : recruitmentReferral ? "Create / retrieve again" : "Create / retrieve code"}
              </button>
            </div>
          </section>

          <p className="mt-6 text-xs text-slate-500">Click tracking, customer attribution, referral history, sales statistics, and commissions are not available from the current backend API.</p>
        </main>
      </div>
    </div>
  );
}
