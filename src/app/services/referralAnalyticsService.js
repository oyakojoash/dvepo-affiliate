function idString(value) {
  if (typeof value === "string") return value.trim() || null;
  if (value && typeof value === "object" && typeof value.toString === "function") {
    const valueString = value.toString();
    return valueString && valueString !== "[object Object]" ? valueString : null;
  }
  return null;
}

function amount(value) {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

function makeGroup({ key, referralId = null, productName = null, productId = null, unmatched = false }) {
  return {
    key,
    referralId,
    productName: productName || (unmatched ? "Unmatched referral" : "Product unavailable"),
    productId,
    unmatched,
    commissionBearingOrders: new Set(),
    paymentConfirmedOrders: new Set(),
    grossAffiliateCommissionKsh: 0,
    refundDeductionsKsh: 0,
    payableEarningsKsh: 0,
    earningStatuses: new Set(),
    earningCount: 0,
  };
}

/**
 * Group backend earning records by a referral ID that was returned by the
 * idempotent referral endpoint for an active promotion. Never infer a product
 * from an earning's product ID: unmatched IDs stay explicitly unmatched.
 */
export function buildReferralAnalytics(memberships = [], referrals = [], earnings = []) {
  const groups = new Map();
  const referralToGroup = new Map();

  const membershipById = new Map(
    memberships
      .filter((membership) => membership?.status === "active" && membership?.product)
      .map((membership) => [idString(membership.id), membership])
      .filter(([membershipId]) => membershipId),
  );

  for (const referral of referrals) {
    const promotionId = idString(referral?.promotionId);
    const referralId = idString(referral?.id);
    const membership = membershipById.get(promotionId);
    const referralProductId = idString(referral?.productId);
    const membershipProductId = idString(membership?.product?.id);
    if (!membership || !referralId || !referralProductId || referralProductId !== membershipProductId) continue;

    const group = makeGroup({
      key: `referral:${referralId}`,
      referralId,
      productName: membership.product.name,
      productId: membershipProductId,
    });
    groups.set(group.key, group);
    referralToGroup.set(referralId, group);
  }

  for (const earning of Array.isArray(earnings) ? earnings : []) {
    const referralId = idString(earning?.referral);
    let group = referralId ? referralToGroup.get(referralId) : null;
    if (!group) {
      const key = referralId ? `unmatched:${referralId}` : "unmatched:missing-referral-id";
      group = groups.get(key);
      if (!group) {
        group = makeGroup({ key, referralId, unmatched: true });
        groups.set(key, group);
      }
    }

    const status = typeof earning?.status === "string" ? earning.status : "unknown";
    const orderId = idString(earning?.order);
    const isVoid = status === "void";
    group.earningCount += 1;
    group.earningStatuses.add(status);
    group.grossAffiliateCommissionKsh += amount(earning?.grossAmountKsh);
    group.refundDeductionsKsh += amount(earning?.refundAmountKsh);
    // `payableAmountKsh` remains populated on void records, so exclude voids.
    if (!isVoid) group.payableEarningsKsh += amount(earning?.payableAmountKsh);

    if (!isVoid && amount(earning?.grossAmountKsh) > 0 && orderId) {
      group.commissionBearingOrders.add(orderId);
      if (earning.availableAt && Number.isFinite(new Date(earning.availableAt).getTime())) {
        group.paymentConfirmedOrders.add(orderId);
      }
    }
  }

  const rows = [...groups.values()].map((group) => ({
    ...group,
    commissionBearingOrderCount: group.commissionBearingOrders.size,
    paymentConfirmedOrderCount: group.paymentConfirmedOrders.size,
    earningStatuses: [...group.earningStatuses].sort(),
    commissionBearingOrders: undefined,
    paymentConfirmedOrders: undefined,
  }));

  rows.sort((left, right) => Number(left.unmatched) - Number(right.unmatched) ||
    left.productName.localeCompare(right.productName) || String(left.referralId || "").localeCompare(String(right.referralId || "")));

  const orderIds = new Set();
  const confirmedOrderIds = new Set();
  for (const earning of Array.isArray(earnings) ? earnings : []) {
    if (earning?.status === "void" || amount(earning?.grossAmountKsh) <= 0) continue;
    const orderId = idString(earning?.order);
    if (!orderId) continue;
    orderIds.add(orderId);
    if (earning.availableAt && Number.isFinite(new Date(earning.availableAt).getTime())) confirmedOrderIds.add(orderId);
  }

  return {
    rows,
    totals: {
      commissionBearingOrderCount: orderIds.size,
      paymentConfirmedOrderCount: confirmedOrderIds.size,
      grossAffiliateCommissionKsh: rows.reduce((sum, row) => sum + row.grossAffiliateCommissionKsh, 0),
      refundDeductionsKsh: rows.reduce((sum, row) => sum + row.refundDeductionsKsh, 0),
      payableEarningsKsh: rows.reduce((sum, row) => sum + row.payableEarningsKsh, 0),
    },
  };
}
