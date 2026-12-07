import assert from "node:assert/strict";
import test, { afterEach } from "node:test";
import { buildReferralAnalytics } from "../src/app/services/referralAnalyticsService.js";
import { getAffiliateFinancials } from "../src/app/services/commissionService.js";

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
});

const memberships = [
  { id: "promotion-a", status: "active", product: { id: "product-a", name: "Product A" } },
  { id: "promotion-b", status: "active", product: { id: "product-b", name: "Product B" } },
];
const referrals = [
  { id: "referral-a", promotionId: "promotion-a", productId: "product-a" },
  { id: "referral-b", promotionId: "promotion-b", productId: "product-b" },
];

test("analytics groups lines by matched product referral and counts distinct orders", () => {
  const earnings = [
    { order: "order-shared", referral: "referral-a", grossAmountKsh: 12, refundAmountKsh: 0, payableAmountKsh: 12, status: "pending" },
    { order: "order-shared", referral: "referral-a", grossAmountKsh: 6, refundAmountKsh: 2, payableAmountKsh: 4, status: "available", availableAt: "2026-04-01T12:00:00.000Z" },
    { order: "order-pending", referral: "referral-a", grossAmountKsh: 3, refundAmountKsh: 0, payableAmountKsh: 3, status: "pending" },
    { order: "order-void", referral: "referral-a", grossAmountKsh: 5, refundAmountKsh: 0, payableAmountKsh: 5, status: "void" },
    // A different product line in the same order appears in its own referral
    // row, while the overall order total remains distinct.
    { order: "order-shared", referral: "referral-b", grossAmountKsh: 8, refundAmountKsh: 0, payableAmountKsh: 8, status: "paid", availableAt: "2026-04-01T12:00:00.000Z" },
  ];

  const result = buildReferralAnalytics(memberships, referrals, earnings);
  const productA = result.rows.find((row) => row.referralId === "referral-a");
  const productB = result.rows.find((row) => row.referralId === "referral-b");

  assert.equal(productA.productName, "Product A");
  assert.equal(productA.commissionBearingOrderCount, 2);
  assert.equal(productA.paymentConfirmedOrderCount, 1);
  assert.equal(productA.grossAffiliateCommissionKsh, 26);
  assert.equal(productA.refundDeductionsKsh, 2);
  assert.equal(productA.payableEarningsKsh, 19);
  assert.deepEqual(productA.earningStatuses, ["available", "pending", "void"]);

  assert.equal(productB.productName, "Product B");
  assert.equal(productB.commissionBearingOrderCount, 1);
  assert.equal(productB.paymentConfirmedOrderCount, 1);
  assert.equal(result.totals.commissionBearingOrderCount, 2);
  assert.equal(result.totals.paymentConfirmedOrderCount, 1);
});

test("unmatched and missing referral identifiers remain unmatched rather than guessed", () => {
  const result = buildReferralAnalytics(memberships, referrals, [
    { order: "order-unknown", referral: "unknown-referral", grossAmountKsh: 4, payableAmountKsh: 4, status: "available" },
    { order: "order-no-referral", grossAmountKsh: 2, payableAmountKsh: 2, status: "pending" },
  ]);

  const unknown = result.rows.find((row) => row.referralId === "unknown-referral");
  const missing = result.rows.find((row) => row.referralId === null);
  assert.equal(unknown.unmatched, true);
  assert.equal(unknown.productName, "Unmatched referral");
  assert.equal(unknown.commissionBearingOrderCount, 1);
  assert.equal(missing.unmatched, true);
  assert.equal(missing.commissionBearingOrderCount, 1);
  assert.equal(result.totals.commissionBearingOrderCount, 2);
});

test("promotion mismatches are not assigned to a product and void earnings are not payable or successful", () => {
  const result = buildReferralAnalytics(memberships, [
    { id: "referral-a", promotionId: "promotion-a", productId: "wrong-product" },
  ], [
    { order: "order-void", referral: "referral-a", grossAmountKsh: 9, refundAmountKsh: 1, payableAmountKsh: 8, status: "void" },
  ]);

  const unmatched = result.rows.find((row) => row.unmatched);
  assert.ok(unmatched);
  assert.equal(unmatched.commissionBearingOrderCount, 0);
  assert.equal(unmatched.paymentConfirmedOrderCount, 0);
  assert.equal(unmatched.payableEarningsKsh, 0);
  assert.equal(unmatched.grossAffiliateCommissionKsh, 9);
});

test("empty earnings return zero metrics while active joined referrals remain visible", () => {
  const result = buildReferralAnalytics(memberships, referrals, []);
  assert.equal(result.rows.length, 2);
  assert.equal(result.rows.every((row) => row.commissionBearingOrderCount === 0), true);
  assert.deepEqual(result.totals, {
    commissionBearingOrderCount: 0,
    paymentConfirmedOrderCount: 0,
    grossAffiliateCommissionKsh: 0,
    refundDeductionsKsh: 0,
    payableEarningsKsh: 0,
  });
});

test("financial date filters use the existing from/to query contract", async () => {
  let requestUrl;
  globalThis.fetch = async (url) => {
    requestUrl = new URL(url);
    return new Response(JSON.stringify({ summary: {}, earnings: [], payouts: [] }), { status: 200 });
  };

  await getAffiliateFinancials({ from: "2026-04-01T00:00:00.000Z", to: "2026-04-30T23:59:59.999Z" });
  assert.equal(requestUrl.pathname, "/api/affiliate/financials");
  assert.equal(requestUrl.searchParams.get("from"), "2026-04-01T00:00:00.000Z");
  assert.equal(requestUrl.searchParams.get("to"), "2026-04-30T23:59:59.999Z");
});

test("failed authenticated financial requests surface their backend error status", async () => {
  globalThis.fetch = async () => new Response(JSON.stringify({ message: "Service unavailable" }), { status: 503 });
  await assert.rejects(getAffiliateFinancials(), (error) => error.status === 503 && /unavailable/i.test(error.message));
});
