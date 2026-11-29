import { commissions } from "../data/mock/commissions";
import { products } from "../data/mock/products";
import { promotions } from "../data/mock/promotions";
import { referrals } from "../data/mock/referrals";
import { getCommissionSummary } from "./commissionService";

const attributedReferrals = referrals.filter((referral) => referral.attributionStatus === "attributed");

// Conversion rate = attributed orders / tracked promotion clicks * 100.
export function getDashboardMetrics() {
  const clicks = promotions.reduce((sum, promotion) => sum + promotion.clicks, 0);
  const commissionSummary = getCommissionSummary();

  return {
    referralClicks: clicks,
    attributedOrders: attributedReferrals.length,
    conversionRate: clicks ? (attributedReferrals.length / clicks) * 100 : 0,
    totalCommissionsEarnedKsh: commissionSummary.totalEarnedKsh,
    pendingCommissionsKsh: commissionSummary.pendingKsh,
    payableCommissionsKsh: commissionSummary.payableKsh,
    paidCommissionsKsh: commissionSummary.paidKsh,
  };
}

export function getTopPromotions(limit = 3) {
  return promotions
    .map((promotion) => {
      const product = products.find((item) => item.id === promotion.productId);
      const orders = attributedReferrals.filter((referral) => referral.promotionId === promotion.id);
      const orderIds = new Set(orders.map((referral) => referral.id));
      const earnedKsh = commissions
        .filter((commission) => orderIds.has(commission.referralId))
        .reduce((sum, commission) => sum + commission.affiliateAllocationKsh, 0);
      return { ...promotion, product, orders: orders.length, earnedKsh };
    })
    .sort((a, b) => b.orders - a.orders || b.clicks - a.clicks)
    .slice(0, limit);
}

export function getRecentActivity(limit = 8) {
  const productById = new Map(products.map((product) => [product.id, product]));
  const commissionByReferral = new Map(commissions.map((commission) => [commission.referralId, commission]));
  const activity = [];

  for (const referral of referrals) {
    const product = productById.get(referral.productId);
    const commission = commissionByReferral.get(referral.id);
    activity.push({
      id: referral.id,
      type: "referral",
      title: product?.name ?? "Referral order",
      detail: referral.attributionStatus === "attributed" ? "Attributed referral order" : "Unattributed visit",
      occurredAt: referral.occurredAt,
      amountKsh: referral.orderValueKsh,
      status: referral.attributionStatus,
    });
    if (commission) {
      activity.push({
        id: commission.id,
        type: "commission",
        title: product?.name ?? "Commission",
        detail: `Commission ${commission.status}`,
        occurredAt: commission.earnedAt,
        amountKsh: commission.affiliateAllocationKsh,
        status: commission.status,
      });
    }
  }

  return activity.sort((a, b) => new Date(b.occurredAt) - new Date(a.occurredAt)).slice(0, limit);
}
