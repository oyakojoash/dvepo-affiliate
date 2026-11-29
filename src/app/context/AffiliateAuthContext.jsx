"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { apiRequest } from "../../lib/api";
import { getAffiliate, updateAuthenticatedAffiliate } from "../services/affiliateService";

const AffiliateAuthContext = createContext(null);
const publicPaths = new Set(["/login", "/register", "/forgot-password", "/reset-password"]);
let sessionRestore;

export function AffiliateAuthProvider({ children }) {
  const [affiliate, setAffiliate] = useState(null);
  const [loading, setLoading] = useState(true);
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    let active = true;
    if (!sessionRestore) {
      sessionRestore = getAffiliate();
      sessionRestore.catch(() => { sessionRestore = null; });
    }
    sessionRestore
      .then((result) => { if (active) setAffiliate(result); })
      .catch(() => { if (active) setAffiliate(null); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (loading) return;
    if (!publicPaths.has(pathname) && !affiliate) router.replace("/login");
    else if (publicPaths.has(pathname) && affiliate) router.replace("/");
  }, [affiliate, loading, pathname, router]);

  const login = useCallback(async (credentials) => {
    const result = await apiRequest("/api/affiliate-auth/login", { method: "POST", body: credentials });
    setAffiliate(result.affiliate);
    return result.affiliate;
  }, []);

  const register = useCallback(async (details) => {
    const result = await apiRequest("/api/affiliate-auth/register", { method: "POST", body: details });
    setAffiliate(result.affiliate);
    return result.affiliate;
  }, []);

  const updateProfile = useCallback(async (changes) => {
    const updated = await updateAuthenticatedAffiliate(affiliate, changes);
    setAffiliate(updated);
    return updated;
  }, [affiliate]);

  const logout = useCallback(async () => {
    try { await apiRequest("/api/affiliate-auth/logout", { method: "POST", body: {} }); }
    finally {
      sessionRestore = null;
      setAffiliate(null);
      router.replace("/login");
    }
  }, [router]);

  const value = useMemo(() => ({ affiliate, loading, login, register, updateProfile, logout }), [affiliate, loading, login, register, updateProfile, logout]);
  const isPublic = publicPaths.has(pathname);
  const shouldWait = loading || (!isPublic && !affiliate) || (isPublic && affiliate);

  return (
    <AffiliateAuthContext.Provider value={value}>
      {shouldWait ? <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-500" role="status">Loading your Affiliate workspace…</div> : children}
    </AffiliateAuthContext.Provider>
  );
}

export function useAffiliateAuth() {
  const context = useContext(AffiliateAuthContext);
  if (!context) throw new Error("useAffiliateAuth must be used inside AffiliateAuthProvider");
  return context;
}
