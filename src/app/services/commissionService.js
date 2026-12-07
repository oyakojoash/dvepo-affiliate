import { commissions, commissionAdjustments, payoutHistory } from "../data/mock/commissions.js";
import { apiRequest } from "../../lib/api.js";

export async function getAffiliateFinancials({ signal, from, to } = {}) {
  const params = new URLSearchParams();
  if (from) params.set("from", from);
  if (to) params.set("to", to);
  const query = params.size ? `?${params}` : "";
  const result = await apiRequest(`/api/affiliate/financials${query}`, { signal });
  return {
    summary: result?.summary && typeof result.summary === "object" && !Array.isArray(result.summary)
      ? result.summary
      : {},
    earnings: Array.isArray(result?.earnings) ? result.earnings : [],
    payouts: Array.isArray(result?.payouts) ? result.payouts : [],
  };
}

export function createPayoutIdempotencyKey() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return `payout-${Date.now()}-${Math.random().toString(36).slice(2, 16)}`;
}

export async function requestAffiliatePayout(amountKsh, idempotencyKey = createPayoutIdempotencyKey()) {
  const result = await apiRequest("/api/affiliate/financials/payouts", {
    method: "POST",
    headers: { "Idempotency-Key": idempotencyKey },
    body: { amountKsh },
  });
  if (!result?.payout || typeof result.payout.status !== "string" || !result.payout.status ||
      !Number.isSafeInteger(result.payout.amountKsh) || result.payout.amountKsh < 1) {
    throw new Error("The payout response could not be confirmed. Retry this request with the same amount.");
  }
  return result.payout;
}

export function formatFinancialAmount(amount) {
  if (typeof amount !== "number" || !Number.isFinite(amount)) return "—";
  return `KSh ${amount.toLocaleString("en-KE", { maximumFractionDigits: 2 })}`;
}

export const MERCHANT_COMMISSION_TIERS = {
  Free: { monthlyFeeKsh: 0, firstPurchaseRate: 0.30, repeatPurchaseRate: 0.20 },
  Starter: { monthlyFeeKsh: 500, firstPurchaseRate: 0.25, repeatPurchaseRate: 0.16 },
  Growth: { monthlyFeeKsh: 800, firstPurchaseRate: 0.20, repeatPurchaseRate: 0.12 },
  Pro: { monthlyFeeKsh: 1200, firstPurchaseRate: 0.15, repeatPurchaseRate: 0.08 },
  Premium: { monthlyFeeKsh: 1600, firstPurchaseRate: 0.10, repeatPurchaseRate: 0.04 },
  Enterprise: { monthlyFeeKsh: 2000, firstPurchaseRate: 0.05, repeatPurchaseRate: 0.03 },
};

export const MAX_REFERRAL_CHAIN_LENGTH = 5;
export const CLICK_ATTRIBUTION_DAYS = 30;
export const COMMISSION_PERIOD_MONTHS = { physical: 5, subscription: 12 };
const specialRepeatRates = new Set([0.04, 0.03]);

export function calculateCommissionPool({ orderValueKsh, merchantPlan, purchaseType }) {
  const tier = MERCHANT_COMMISSION_TIERS[merchantPlan];
  if (!tier) throw new Error(`Unknown merchant plan: ${merchantPlan}`);
  if (!Number.isFinite(orderValueKsh) || orderValueKsh < 0) throw new Error("Order value must be a non-negative number");
  if (purchaseType !== "first" && purchaseType !== "repeat") throw new Error("Purchase type must be first or repeat");
  const rate = purchaseType === "first" ? tier.firstPurchaseRate : tier.repeatPurchaseRate;
  const affiliatePoolRate = purchaseType === "first" ? 0.60 : (specialRepeatRates.has(rate) ? 1 : 0.80);
  const commissionPoolKsh = orderValueKsh * rate;
  return {
    rate,
    commissionPoolKsh,
    affiliatePoolRate,
    dvepoShareKsh: commissionPoolKsh * (1 - affiliatePoolRate),
    affiliateChainPoolKsh: commissionPoolKsh * affiliatePoolRate,
  };
}

// Each affiliate receives 60% of the remaining affiliate pool; the last gets the remainder.
export function allocateAffiliateChain(affiliatePoolKsh, affiliateIds = [], customerId) {
  const chain = [...new Set(affiliateIds.filter((affiliateId) => affiliateId && affiliateId !== customerId))].slice(0, MAX_REFERRAL_CHAIN_LENGTH);
  if (!chain.length) return [];
  let remaining = affiliatePoolKsh;
  return chain.map((affiliateId, index) => {
    const amountKsh = index === chain.length - 1 ? remaining : remaining * 0.60;
    remaining -= amountKsh;
    return { affiliateId, amountKsh };
  });
}

export function isEligibleTrackedClick({ affiliateId, customerId, clickAt, purchaseAt }) {
  if (!affiliateId || affiliateId === customerId || !clickAt || !purchaseAt) return false;
  const elapsed = new Date(purchaseAt).getTime() - new Date(clickAt).getTime();
  return Number.isFinite(elapsed) && elapsed >= 0 && elapsed <= CLICK_ATTRIBUTION_DAYS * 24 * 60 * 60 * 1000;
}

export function isWithinCommissionPeriod({ firstConfirmedPurchaseAt, purchaseAt, itemType }) {
  const months = COMMISSION_PERIOD_MONTHS[itemType];
  if (!months || !firstConfirmedPurchaseAt || !purchaseAt) return false;
  const start = new Date(firstConfirmedPurchaseAt);
  const end = new Date(start);
  end.setUTCMonth(end.getUTCMonth() + months);
  const purchase = new Date(purchaseAt);
  return purchase >= start && purchase <= end;
}

export function getCommissionStatus({ customerConfirmed, merchantConfirmed, disputed = false, initialStatus = "pending" }) {
  if (disputed) return "disputed";
  if (initialStatus === "paid" || initialStatus === "reversed") return initialStatus;
  return customerConfirmed && merchantConfirmed ? "payable" : "pending";
}

export function calculateRefundReversal(affiliateAllocationKsh, { refundType, refundAmountKsh, orderValueKsh, reverseFullRefund = true }) {
  if (refundType === "full") return reverseFullRefund ? affiliateAllocationKsh : 0;
  if (refundType !== "partial" || orderValueKsh <= 0) throw new Error("Refund must be full or partial with a positive order value");
  const proportion = Math.min(1, Math.max(0, refundAmountKsh / orderValueKsh));
  return affiliateAllocationKsh * proportion;
}

export function getCommissions({ status, purchaseType, from, to, search } = {}) {
  const query = search?.trim().toLowerCase();
  return commissions.filter((item) => {
    const date = item.purchaseAt.slice(0, 10);
    return (!status || item.status === status) &&
      (!purchaseType || item.purchaseType === purchaseType) &&
      (!from || date >= from) && (!to || date <= to) &&
      (!query || [item.id, item.orderId, item.merchantName, item.status].some((value) => value.toLowerCase().includes(query)));
  });
}

export function getCommissionSummary(records = commissions) {
  const sum = (state) => records.filter((item) => state.includes(item.status)).reduce((total, item) => total + item.affiliateAllocationKsh, 0);
  const reversedKsh = commissionAdjustments.reduce((total, adjustment) => total + adjustment.amountKsh, 0);
  return {
    totalEarnedKsh: Math.max(0, records.reduce((total, item) => total + item.affiliateAllocationKsh, 0) - reversedKsh),
    pendingKsh: sum(["pending"]),
    payableKsh: sum(["payable"]),
    paidKsh: sum(["paid"]),
    reversedKsh,
  };
}

export function getCommissionAdjustments() {
  return commissionAdjustments;
}

export function getPayoutHistory() {
  return payoutHistory;
}

export function sumCommissionAmounts(records = commissions) {
  return records.reduce((total, commission) => total + commission.affiliateAllocationKsh, 0);
}
