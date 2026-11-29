"use client";

import Image from "next/image";
import { useEffect, useMemo, useState } from "react";
import Header from "../components/layout/Header";
import Sidebar from "../components/layout/Sidebar";
import { useAffiliateAuth } from "../context/AffiliateAuthContext";
import {
  getPromotionCatalog,
  getPromotions,
  joinPromotion,
} from "../services/promotionService";

const PAGE_SIZE = 20;
const statusStyles = {
  active: "bg-emerald-50 text-emerald-700",
  eligible: "bg-cyan-50 text-cyan-800",
  withdrawn: "bg-slate-100 text-slate-600",
};
const statusLabels = { active: "Joined", eligible: "Eligible to join", withdrawn: "Withdrawn" };

function ProductImage({ item }) {
  const initials = item.name.split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase() || "?";
  if (!item.image) return <div className="flex h-32 items-center justify-center bg-gradient-to-br from-cyan-50 to-sky-100 text-4xl font-bold text-cyan-700" aria-hidden="true">{initials}</div>;
  return <div className="relative h-32 bg-slate-50"><Image src={item.image} alt={item.name} fill unoptimized sizes="(max-width: 768px) 100vw, 33vw" className="object-cover" /></div>;
}

function SummaryCard({ label, value, detail, accent }) {
  return <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"><p className="text-sm font-medium text-slate-500">{label}</p><p className={`mt-3 text-3xl font-bold tracking-tight ${accent}`}>{value}</p><p className="mt-2 text-xs text-slate-500">{detail}</p></div>;
}

export default function PromotionsPage() {
  const { logout } = useAffiliateAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All categories");
  const [status, setStatus] = useState("all");
  const [catalog, setCatalog] = useState([]);
  const [memberships, setMemberships] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: PAGE_SIZE, total: 0, pages: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retryCount, setRetryCount] = useState(0);
  const [joiningId, setJoiningId] = useState(null);
  const [message, setMessage] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    Promise.all([
      getPromotionCatalog({ page: pagination.page, limit: PAGE_SIZE, signal: controller.signal }),
      getPromotions({ signal: controller.signal }),
    ]).then(([catalogResult, membershipResult]) => {
      if (!active) return;
      setCatalog(catalogResult.items);
      setPagination(catalogResult.pagination);
      setMemberships(membershipResult);
    }).catch((reason) => {
      if (!active || controller.signal.aborted) return;
      if (reason.status === 401) void logout().catch(() => {});
      setError(reason.message || "Promotions could not be loaded.");
    }).finally(() => { if (active && !controller.signal.aborted) setLoading(false); });
    return () => { active = false; controller.abort(); };
  }, [pagination.page, retryCount, logout]);

  const categories = useMemo(() => [...new Set(catalog.map((item) => item.category).filter(Boolean))].sort(), [catalog]);
  const membershipsByProduct = useMemo(() => new Map(memberships.filter((item) => item.product?.id).map((item) => [item.product.id, item])), [memberships]);
  const rows = useMemo(() => catalog.map((item) => {
    const membership = membershipsByProduct.get(item.id);
    const membershipStatus = membership?.status ?? item.membershipStatus;
    const state = membershipStatus === "withdrawn" ? "withdrawn" : (membershipStatus === "active" || item.joined) ? "active" : "eligible";
    return { ...item, membership, state };
  }), [catalog, membershipsByProduct]);
  const filtered = rows.filter((item) => {
    const search = query.trim().toLowerCase();
    const matchesSearch = !search || `${item.name} ${item.description} ${item.category} ${item.merchant?.name ?? ""} ${item.merchant?.storeName ?? ""}`.toLowerCase().includes(search);
    return matchesSearch && (category === "All categories" || item.category === category) && (status === "all" || item.state === status);
  });
  const activeCount = memberships.filter((item) => item.status === "active").length;
  const availableCount = rows.filter((item) => item.state === "eligible").length;

  async function handleJoin(item) {
    if (joiningId || item.state !== "eligible") return;
    setJoiningId(item.id);
    setMessage("");
    try {
      const joined = await joinPromotion(item.id);
      setCatalog((current) => current.map((product) => product.id === item.id ? { ...product, joined: true, membershipStatus: "active" } : product));
      setMemberships((current) => [joined, ...current.filter((membership) => membership.product?.id !== item.id)]);
      setMessage("You joined this promotion successfully.");
    } catch (reason) {
      if (reason.status === 401) void logout().catch(() => {});
      if (reason.status === 409) {
        try {
          const [catalogResult, membershipResult] = await Promise.all([
            getPromotionCatalog({ page: pagination.page, limit: PAGE_SIZE }),
            getPromotions(),
          ]);
          setCatalog(catalogResult.items);
          setPagination(catalogResult.pagination);
          setMemberships(membershipResult);
        } catch {
          // Keep the current view intact if reconciliation also fails.
        }
      }
      setMessage(reason.message || "Could not join this promotion.");
    } finally { setJoiningId(null); }
  }

  const money = (value, currency) => {
    if (typeof value !== "number") return "Price unavailable";
    try { return new Intl.NumberFormat("en-KE", { style: "currency", currency }).format(value); }
    catch { return `${value.toLocaleString("en-KE")} ${currency}`; }
  };

  return <div className="min-h-screen bg-slate-50 text-slate-900">
    <Sidebar mobileOpen={mobileOpen} onClose={() => setMobileOpen(false)} />
    <div className="min-h-screen lg:pl-64">
      <Header title="My Promotions" onMenuClick={() => setMobileOpen(true)} />
      <main className="mx-auto max-w-[1600px] p-4 sm:p-6 lg:p-8">
        <section className="mb-7"><p className="text-sm font-medium text-cyan-700">Affiliate workspace</p><h2 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">Promotions</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">Browse products approved for affiliate promotion and manage your current memberships. Referral links and tracking are not available here.</p></section>

        <section aria-label="Promotion summary" className="mb-7 grid gap-4 sm:grid-cols-3">
          <SummaryCard label="Products available to join" value={pagination.total} detail="Approved products across the catalogue" accent="text-cyan-700" />
          <SummaryCard label="Eligible on this page" value={availableCount} detail="Not currently joined or withdrawn" accent="text-slate-900" />
          <SummaryCard label="Active memberships" value={activeCount} detail="Your active promotions" accent="text-emerald-700" />
        </section>

        <section aria-label="Filter promotions" className="mb-6 grid gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-3">
          <div><label htmlFor="promotion-search" className="mb-1 block text-xs font-semibold text-slate-600">Search products or stores</label><input id="promotion-search" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search name, merchant, or category" className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100" /></div>
          <div><label htmlFor="promotion-category" className="mb-1 block text-xs font-semibold text-slate-600">Category</label><select id="promotion-category" value={category} onChange={(event) => setCategory(event.target.value)} className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-cyan-500"><option>All categories</option>{categories.map((item) => <option key={item}>{item}</option>)}</select></div>
          <div><label htmlFor="promotion-status" className="mb-1 block text-xs font-semibold text-slate-600">Promotion status</label><select id="promotion-status" value={status} onChange={(event) => setStatus(event.target.value)} className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-cyan-500"><option value="all">All statuses</option><option value="active">Joined</option><option value="eligible">Eligible to join</option><option value="withdrawn">Withdrawn</option></select></div>
        </section>

        <section aria-label="Your memberships" className="mb-7 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between gap-3"><div><h3 className="font-bold">Your memberships</h3><p className="mt-1 text-sm text-slate-500">Active and withdrawn memberships returned for your account.</p></div><span className="text-xs text-slate-400">{memberships.length} total</span></div>
          {memberships.length ? <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{memberships.map((membership, index) => <div key={membership.id || `${membership.product?.id}-${index}`} className="rounded-lg border border-slate-100 bg-slate-50 p-4"><div className="flex items-start justify-between gap-2"><p className="font-semibold text-slate-800">{membership.product?.name ?? "Product details unavailable"}</p><span className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-semibold ${membership.status === "active" ? statusStyles.active : statusStyles.withdrawn}`}>{membership.status === "active" ? "Active" : membership.status === "withdrawn" ? "Withdrawn" : membership.status}</span></div><p className="mt-1 text-sm text-slate-500">{membership.product?.merchant?.storeName || membership.product?.merchant?.name || "Store unavailable"}</p></div>)}</div> : <p className="mt-4 text-sm text-slate-500">You have no promotions yet.</p>}
        </section>

        {message && <p role="status" className="mb-4 rounded-lg border border-cyan-200 bg-cyan-50 p-3 text-sm text-cyan-900">{message}</p>}
        {error ? <section className="rounded-xl border border-rose-200 bg-white px-6 py-12 text-center"><h3 className="font-semibold text-slate-800">Promotions could not be loaded</h3><p className="mt-2 text-sm text-rose-700">{error}</p><button type="button" onClick={() => { setLoading(true); setError(""); setRetryCount((value) => value + 1); }} className="mt-4 rounded-lg bg-cyan-600 px-4 py-2 text-sm font-semibold text-white hover:bg-cyan-700">Retry</button></section> : loading ? <p role="status" className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">Loading promotions…</p> : pagination.total === 0 ? <p className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">There are no products available for affiliate promotion.</p> : <>
          <p className="mb-4 text-sm text-slate-500" aria-live="polite">Showing {filtered.length} of {catalog.length} products on page {pagination.page} ({pagination.total} total)</p>
          {filtered.length ? <section aria-label="Promotions and eligible products" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{filtered.map((item) => <article key={item.id} className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <ProductImage item={item} />
            <div className="flex flex-1 flex-col p-5"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="text-xs font-medium text-cyan-700">{item.category || "Uncategorized"}</p><h3 className="mt-1 text-lg font-bold text-slate-900">{item.name}</h3><p className="mt-1 text-sm text-slate-500">{item.merchant?.storeName || item.merchant?.name || "Store information unavailable"}</p></div><span className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-semibold ${statusStyles[item.state]}`}>{statusLabels[item.state]}</span></div>
              {item.description && <p className="mt-3 line-clamp-3 text-sm leading-5 text-slate-600">{item.description}</p>}<p className="mt-4 text-xl font-bold text-slate-900">{money(item.price, item.currency)}</p>
              <div className="mt-auto pt-5"><button type="button" disabled={joiningId !== null || item.state !== "eligible"} onClick={() => handleJoin(item)} className="w-full rounded-lg bg-cyan-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-cyan-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-600">{joiningId === item.id ? "Joining…" : item.state === "active" ? "Already joined" : item.state === "withdrawn" ? "Previously withdrawn" : "Join promotion"}</button></div>
            </div>
          </article>)}</section> : <section className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center"><h3 className="font-semibold text-slate-800">No promotions match those filters</h3><p className="mt-2 text-sm text-slate-500">Search and filters apply to the current catalogue page.</p><button type="button" onClick={() => { setQuery(""); setCategory("All categories"); setStatus("all"); }} className="mt-4 rounded-lg border border-cyan-200 px-4 py-2 text-sm font-semibold text-cyan-800 hover:bg-cyan-50">Clear filters</button></section>}
          {pagination.pages > 1 && <nav aria-label="Promotion catalogue pages" className="mt-6 flex items-center justify-center gap-4"><button type="button" disabled={pagination.page <= 1 || loading} onClick={() => { setLoading(true); setPagination((current) => ({ ...current, page: Math.max(1, current.page - 1) })); }} className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 disabled:opacity-50">Previous</button><span className="text-sm text-slate-600">Page {pagination.page} of {pagination.pages}</span><button type="button" disabled={pagination.page >= pagination.pages || loading} onClick={() => { setLoading(true); setPagination((current) => ({ ...current, page: Math.min(current.pages, current.page + 1) })); }} className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 disabled:opacity-50">Next</button></nav>}
        </>}
        <p className="mt-7 text-xs text-slate-500">Referral links, click tracking, conversion reporting and commission figures are not available in this integration.</p>
      </main>
    </div>
  </div>;
}
