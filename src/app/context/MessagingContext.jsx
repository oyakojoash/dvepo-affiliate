"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useAffiliateAuth } from "./AffiliateAuthContext";
import { getAffiliateUnreadCount } from "../services/messageService";

const MessagingContext = createContext(null);

export function MessagingProvider({ children }) {
  const { affiliate, loading: authLoading, logout } = useAffiliateAuth();
  const [unreadCount, setUnreadCount] = useState(0);

  const refreshUnreadCount = useCallback(async () => {
    if (!affiliate) {
      setUnreadCount(0);
      return 0;
    }
    try {
      const result = await getAffiliateUnreadCount();
      const count = Number.isFinite(result?.unreadCount) ? result.unreadCount : 0;
      setUnreadCount(count);
      return count;
    } catch (error) {
      if (error.status === 401) void logout().catch(() => {});
      throw error;
    }
  }, [affiliate, logout]);

  useEffect(() => {
    if (authLoading || !affiliate) return undefined;
    const initialRefresh = window.setTimeout(() => refreshUnreadCount().catch(() => {}), 0);
    const interval = window.setInterval(() => refreshUnreadCount().catch(() => {}), 60000);
    return () => {
      window.clearTimeout(initialRefresh);
      window.clearInterval(interval);
    };
  }, [affiliate, authLoading, refreshUnreadCount]);

  const visibleUnreadCount = affiliate ? unreadCount : 0;
  const value = useMemo(() => ({ unreadCount: visibleUnreadCount, refreshUnreadCount }), [visibleUnreadCount, refreshUnreadCount]);
  return <MessagingContext.Provider value={value}>{children}</MessagingContext.Provider>;
}

export function useMessaging() {
  const context = useContext(MessagingContext);
  if (!context) throw new Error("useMessaging must be used inside MessagingProvider");
  return context;
}
