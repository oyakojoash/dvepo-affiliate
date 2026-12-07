"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import Header from "../components/layout/Header";
import Sidebar from "../components/layout/Sidebar";
import { useAffiliateAuth } from "../context/AffiliateAuthContext";
import { getPromotionCatalog, getPromotions, joinPromotion } from "../services/promotionService";
import { createProductReferral, retrieveProductReferrals } from "../services/referralService";
import { copyProductReferralLink } from "../utils/referralLink";

const PAGE_SIZE = 12;
const formatPrice = (price, currency) => {
  if (typeof price !== "number" || !Number.isFinite(price)) return null;
  try {
    if (currency) return new Intl.NumberFormat("en-KE", { style: "currency", currency }).format(price);
  } catch {
    // Display the supplied amount and currency if the currency code is unsupported.
  }
  return `${price.toLocaleString("en-KE")}${currency ? ` ${currency}` : ""}`;
};

function ImageWithFallback({ src, alt, className, sizes, width, height, fill = false, fallback }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) return fallback;

  let useNextImage = false;
  try {
    const url = new URL(src);
    useNextImage = url.hostname === "res.cloudinary.com";
  } catch {
    useNextImage = false;
  }

  const imageProps = { src, alt, className, onError: () => setFailed(true) };
  if (fill) imageProps.fill = true;
  else { imageProps.width = width; imageProps.height = height; }
  if (sizes) imageProps.sizes = sizes;

  if (useNextImage) return <Image {...imageProps} alt={alt} />;

  // Backend images load directly to avoid Next optimizer requests to private localhost IPs.
  const directImageProps = { ...imageProps };
  delete directImageProps.fill;
  if (fill) directImageProps.className = `${className || ""} absolute inset-0 h-full w-full`;
  // eslint-disable-next-line @next/next/no-img-element
  return <img {...directImageProps} alt={alt} loading="lazy" />;
}

function ProductImage({ product }) {
  const initials = (product.name || "?").trim().split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase();
  const fallback = <div className="flex h-36 items-center justify-center bg-gradient-to-br from-cyan-50 to-sky-100 text-4xl font-bold text-cyan-700" aria-hidden="true">{initials}</div>;
  return <div className="relative h-36 w-full bg-slate-50"><ImageWithFallback src={product.image} alt={product.name} fill sizes="(max-width: 768px) 100vw, 33vw" className="object-cover" fallback={fallback} /></div>;
}

export default function ProductsPage() {
  const { logout } = useAffiliateAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [searchScope, setSearchScope] = useState("name");
  const [category, setCategory] = useState("All categories");
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [totalResults, setTotalResults] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retryCount, setRetryCount] = useState(0);
  const [operation, setOperation] = useState(null);
  const membershipByProduct = useRef({});
  const [referralByProduct, setReferralByProduct] = useState({});
  const [actionErrorByProduct, setActionErrorByProduct] = useState({});
  const [actionStatusByProduct, setActionStatusByProduct] = useState({});
  const [copyStatusByProduct, setCopyStatusByProduct] = useState({});
  const inFlightProducts = useRef(new Set());
  const serverSearch = searchScope === "name" ? query.trim() : "";

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    const timer = setTimeout(() => {
      setLoading(true);
      setError("");
      getPromotionCatalog({
        search: serverSearch,
        category: category === "All categories" ? "" : category,
        page: currentPage,
        limit: PAGE_SIZE,
        signal: controller.signal,
      })
        .then((result) => {
          if (!active) return;
          setProducts(result.products);
          setCurrentPage(result.currentPage);
          setTotalPages(result.totalPages);
          setTotalResults(result.totalResults);
          setCategories((existing) => [...new Set([...existing, ...result.products.map((product) => product.category).filter(Boolean)])].sort());
        })
        .catch((reason) => {
          if (!active || controller.signal.aborted) return;
          setError(reason.message || "Products could not be loaded.");
        })
        .finally(() => { if (active && !controller.signal.aborted) setLoading(false); });
    }, serverSearch ? 250 : 0);

    return () => {
      active = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [serverSearch, category, currentPage, retryCount]);

  useEffect(() => {
    if (!products.length) return undefined;
    let active = true;
    const productIds = new Set(products.map((product) => product.id));
    getPromotions()
      .then(async (memberships) => {
        if (!active) return;
        const joined = memberships.filter((membership) =>
          membership.status === "active" && membership.product?.id && productIds.has(membership.product.id),
        );
        const { referrals, errors } = await retrieveProductReferrals(joined);
        if (!active) return;
        setReferralByProduct((current) => ({
          ...current,
          ...Object.fromEntries(joined.filter((membership) => referrals[membership.id])
            .map((membership) => [membership.product.id, referrals[membership.id]])),
        }));
        setActionErrorByProduct((current) => ({
          ...current,
          ...Object.fromEntries(joined.filter((membership) => errors[membership.id])
            .map((membership) => [membership.product.id, errors[membership.id]])),
        }));
        for (const membership of joined) membershipByProduct.current[membership.product.id] = membership;
      })
      .catch((reason) => {
        if (!active) return;
        const message = reason?.message || "Joined promotions could not be loaded.";
        setActionErrorByProduct((current) => ({
          ...current,
          ...Object.fromEntries(products.filter((product) => product.joined || product.membershipStatus === "active")
            .map((product) => [product.id, message])),
        }));
        if (reason?.status === 401) void logout().catch(() => {});
      });
    return () => { active = false; };
  }, [products, logout]);

  const visibleProducts = useMemo(() => {
    const search = query.trim().toLowerCase();
    if (!search) return products;
    return products.filter((product) => {
      const searchableFields = searchScope === "name"
        ? product.name
        : `${product.merchantName || ""} ${product.category || ""}`;
      return searchableFields.toLowerCase().includes(search);
    });
  }, [products, query, searchScope]);

  function changeSearch(value) {
    setQuery(value);
    setCurrentPage(1);
  }

  function changeCategory(value) {
    setCategory(value);
    setCurrentPage(1);
  }

  function messageForReferralError(reason, phase) {
    if (reason?.code === "PROMOTION_WITHDRAWN") {
      return "This promotion was withdrawn and cannot be used to create a referral code.";
    }
    if (reason?.status === 400) return "The promotion request was invalid. Refresh the page and try again.";
    if (reason?.status === 404) return "This promotion is no longer available for your account.";
    if (reason?.status === 409) {
      return phase === "joining"
        ? "This product is no longer eligible to join. Refresh the page and try again."
        : "The promotion could not be used. Refresh the page and try again.";
    }
    if (reason?.status === 503) return "Referral code creation is temporarily unavailable. Please try again.";
    if (reason?.message === "Unable to reach the server. Check your connection and try again.") {
      return reason.message;
    }
    return "The referral code could not be created. Please try again.";
  }

  async function handleCreateReferral(product) {
    if (inFlightProducts.current.has(product.id)) return;
    inFlightProducts.current.add(product.id);
    setOperation({ productId: product.id, phase: "checking" });
    setActionErrorByProduct((current) => ({ ...current, [product.id]: "" }));
    setActionStatusByProduct((current) => ({ ...current, [product.id]: "" }));
    setCopyStatusByProduct((current) => ({ ...current, [product.id]: "" }));

    let phase = "checking";
    try {
      let membership = membershipByProduct.current[product.id];

      if (!membership) {
        const memberships = await getPromotions();
        membership = memberships.find((item) => item.product?.id === product.id);

        if (membership?.status === "withdrawn") {
          const withdrawnError = new Error("Promotion withdrawn");
          withdrawnError.code = "PROMOTION_WITHDRAWN";
          throw withdrawnError;
        }

        if (membership?.status === "active") {
          membershipByProduct.current[product.id] = membership;
        } else if (membership) {
          throw new Error("Promotion is not active");
        }
      }

      if (!membership) {
        phase = "joining";
        setOperation({ productId: product.id, phase });
        try {
          membership = await joinPromotion(product.id);
        } catch (joinError) {
          // A concurrent tab may have joined after the membership lookup.
          if (joinError?.status !== 409) throw joinError;
          const latestMemberships = await getPromotions();
          membership = latestMemberships.find((item) => item.product?.id === product.id && item.status === "active");
          if (!membership) throw joinError;
        }

        if (membership.status !== "active") {
          const inactiveError = new Error("Promotion is not active");
          inactiveError.code = "PROMOTION_WITHDRAWN";
          throw inactiveError;
        }

        // Keep the successful join so a referral failure can be retried without joining again.
        membershipByProduct.current[product.id] = membership;
      }

      if (!membership?.id || !/^[0-9a-fA-F]{24}$/.test(membership.id)) {
        throw new Error("The promotion membership response was invalid.");
      }

      phase = "creating";
      setOperation({ productId: product.id, phase });
      const referral = await createProductReferral(membership.id);
      setReferralByProduct((current) => ({ ...current, [product.id]: referral }));
      setActionStatusByProduct((current) => ({
        ...current,
        [product.id]: "Referral code created or retrieved successfully.",
      }));
    } catch (reason) {
      const userMessage = reason?.status === 401
        ? "Your affiliate session has expired. Sign in again."
        : messageForReferralError(reason, phase);
      setActionErrorByProduct((current) => ({ ...current, [product.id]: userMessage }));
      if (reason?.status === 401) void logout().catch(() => {});
    } finally {
      inFlightProducts.current.delete(product.id);
      setOperation(null);
    }
  }

  async function handleCopyCode(productId, referralCode) {
    setCopyStatusByProduct((current) => ({ ...current, [productId]: "" }));
    try {
      if (!navigator.clipboard?.writeText) throw new Error("Clipboard unavailable");
      await copyProductReferralLink(referralCode);
      setCopyStatusByProduct((current) => ({ ...current, [productId]: "Referral link copied." }));
    } catch {
      setCopyStatusByProduct((current) => ({
        ...current,
        [productId]: "Could not copy the referral link. Please try again.",
      }));
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Sidebar mobileOpen={mobileOpen} onClose={() => setMobileOpen(false)} />
      <div className="min-h-screen lg:pl-64">
        <Header title="Discover Products" onMenuClick={() => setMobileOpen(true)} />
        <main className="mx-auto max-w-[1600px] p-4 sm:p-6 lg:p-8">
          <section className="mb-7"><p className="text-sm font-medium text-cyan-700">Merchant marketplace</p><h2 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">Find products to share</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">Browse products published by participating merchants.</p></section>
          <section aria-label="Search products" className="mb-6 grid gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-[1fr_auto_auto]">
            <div><label htmlFor="product-search" className="mb-1 block text-xs font-semibold text-slate-600">Search products</label><input id="product-search" value={query} onChange={(event) => changeSearch(event.target.value)} placeholder={searchScope === "name" ? "Search product names" : "Search loaded merchant/category results"} className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100" /></div>
            <div><label htmlFor="search-scope" className="mb-1 block text-xs font-semibold text-slate-600">Search in</label><select id="search-scope" value={searchScope} onChange={(event) => { setSearchScope(event.target.value); setCurrentPage(1); }} className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100"><option value="name">Product name (catalogue)</option><option value="merchant">Merchant/category (loaded page)</option></select></div>
            <div><label htmlFor="category-filter" className="mb-1 block text-xs font-semibold text-slate-600">Category</label><select id="category-filter" value={category} onChange={(event) => changeCategory(event.target.value)} className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100 sm:min-w-48"><option>All categories</option>{categories.map((item) => <option key={item}>{item}</option>)}</select></div>
          </section>
          <p className="mb-5 text-xs text-slate-500">Product-name search is handled by the catalogue. Merchant/category search checks the currently loaded page. Category options are collected from pages visited.</p>
          {loading && <p className="mb-5 rounded-lg border border-slate-200 bg-white p-4 text-sm text-slate-600" role="status">Loading products…</p>}
          {error && <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800" role="alert"><span>{error}</span><button type="button" onClick={() => setRetryCount((count) => count + 1)} className="rounded-lg border border-red-300 bg-white px-4 py-2 font-semibold hover:bg-red-100">Retry</button></div>}

          {!loading && !error && totalResults === 0 && <p className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">{serverSearch || category !== "All categories" ? "No products match the selected catalogue filters." : "No products are currently available in this catalogue."}</p>}
          {!loading && !error && totalResults > 0 && visibleProducts.length === 0 && <p className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">No products on this page match your search.</p>}

          {!loading && !error && visibleProducts.length > 0 && <>
            <section aria-label="Product results" aria-busy={loading} className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {visibleProducts.map((product) => {
                const price = formatPrice(product.price, product.currency);
                const available = product.available;
                const initials = (product.merchantName || "M").trim().split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase();
                const merchantFallback = <span className="flex h-8 w-8 items-center justify-center rounded-full bg-cyan-50 text-xs font-bold text-cyan-800" aria-hidden="true">{initials}</span>;
                return <article key={product.id} className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
                  <ProductImage product={product} />
                  <div className="flex flex-1 flex-col p-5">
                    <div className="flex items-start justify-between gap-3"><div className="min-w-0">{product.category && <p className="text-xs font-medium text-cyan-700">{product.category}</p>}<h3 className="mt-1 text-lg font-bold text-slate-900">{product.name}</h3>{product.merchantName && <div className="mt-2 flex items-center gap-2 text-sm text-slate-500">{product.merchantLogo && <ImageWithFallback src={product.merchantLogo} alt="" width={32} height={32} className="h-8 w-8 rounded-full object-cover" fallback={merchantFallback} />}<span>{product.merchantName}</span></div>}</div>{typeof available === "boolean" && <span className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-semibold ${available ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>{available ? "Available" : "Unavailable"}</span>}</div>
                    {product.description && <p className="mt-3 line-clamp-3 text-sm leading-5 text-slate-600">{product.description}</p>}
                    {price && <p className="mt-5 text-xl font-bold text-slate-900">{price}</p>}
                    <div className="mt-auto pt-5">
                      {referralByProduct[product.id] ? (
                        <div className="rounded-lg border border-cyan-100 bg-cyan-50 p-3">
                          <p className="text-xs font-semibold text-cyan-900">Your referral code</p>
                          <p className="mt-1 break-all font-mono text-sm text-cyan-900" aria-label={`Referral code for ${product.name}`}>
                            {referralByProduct[product.id].referralCode}
                          </p>
                          <button type="button" onClick={() => handleCopyCode(product.id, referralByProduct[product.id].referralCode)} className="mt-3 rounded-md border border-cyan-200 bg-white px-3 py-2 text-sm font-semibold text-cyan-800 hover:bg-cyan-100">
                            Copy referral link
                          </button>
                          {copyStatusByProduct[product.id] && <p className="mt-2 text-xs text-cyan-900" role="status" aria-live="polite">{copyStatusByProduct[product.id]}</p>}
                        </div>
                      ) : product.joined || product.membershipStatus === "active" ? (
                        <div className="rounded-lg border border-amber-100 bg-amber-50 p-3">
                          <p className="text-sm text-amber-900">{actionErrorByProduct[product.id] || "Referral code is not available yet."}</p>
                          <button type="button" disabled={operation !== null} onClick={() => handleCreateReferral(product)} className="mt-3 rounded-md border border-amber-200 bg-white px-3 py-2 text-sm font-semibold text-amber-900 hover:bg-amber-100 disabled:cursor-wait disabled:opacity-60">Retry referral code</button>
                        </div>
                      ) : (
                        <button type="button" disabled={operation !== null} onClick={() => handleCreateReferral(product)} className="w-full rounded-lg bg-cyan-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-cyan-700 disabled:cursor-wait disabled:opacity-60">
                          {operation?.productId === product.id
                            ? operation.phase === "joining" ? "Joining promotion..." : operation.phase === "creating" ? "Generating code..." : "Checking promotion..."
                            : "Join & Generate Referral Code"}
                        </button>
                      )}
                      {actionStatusByProduct[product.id] && <p className="mt-2 text-xs text-emerald-800" role="status" aria-live="polite">{actionStatusByProduct[product.id]}</p>}
                      {actionErrorByProduct[product.id] && <p className="mt-2 text-xs text-rose-700" role="alert">{actionErrorByProduct[product.id]}</p>}
                    </div>
                  </div>
                </article>;
              })}
            </section>
            {totalPages > 1 && <nav aria-label="Product pages" className="mt-6 flex items-center justify-center gap-4"><button type="button" disabled={currentPage <= 1 || loading} onClick={() => setCurrentPage((page) => Math.max(1, page - 1))} className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50">Previous</button><span className="text-sm text-slate-600">Page {currentPage} of {totalPages} <span className="text-slate-400">· {totalResults} products</span></span><button type="button" disabled={currentPage >= totalPages || loading} onClick={() => setCurrentPage((page) => Math.min(totalPages, page + 1))} className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50">Next</button></nav>}
          </>}
          <p className="mt-6 text-xs text-slate-500"><Link href="/" className="font-semibold text-cyan-700 hover:text-cyan-900">Return to dashboard</Link></p>
        </main>
      </div>
    </div>
  );
}
