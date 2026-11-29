// Illustrative affiliate-facing ledger. No live commission API is configured.
// The listed affiliateAllocationKsh is only this logged-in demo affiliate's share.
export const commissions = [
  { id: "COM-1052", orderId: "ORD-2088", referralId: "REF-1048", merchantName: "Tech Hub Kenya", merchantPlan: "Free", orderValueKsh: 8000, purchaseAt: "2026-10-19T09:30:00.000Z", purchaseType: "first", commissionRate: 0.30, commissionPoolKsh: 2400, affiliatePoolRate: 0.60, affiliateAllocationKsh: 1440, dvepoShareKsh: 960, status: "pending", itemType: "physical", customerConfirmed: false, merchantConfirmed: false, adjustmentOf: null },
  { id: "COM-1051", orderId: "ORD-2084", referralId: "REF-1047", merchantName: "Active Life", merchantPlan: "Starter", orderValueKsh: 7400, purchaseAt: "2026-10-17T12:15:00.000Z", purchaseType: "repeat", commissionRate: 0.16, commissionPoolKsh: 1184, affiliatePoolRate: 0.80, affiliateAllocationKsh: 947.2, dvepoShareKsh: 236.8, status: "payable", itemType: "physical", customerConfirmed: true, merchantConfirmed: true, adjustmentOf: null },
  { id: "COM-1050", orderId: "ORD-2079", referralId: "REF-1046", merchantName: "Gadget Point", merchantPlan: "Premium", orderValueKsh: 9600, purchaseAt: "2026-10-13T08:40:00.000Z", purchaseType: "first", commissionRate: 0.10, commissionPoolKsh: 960, affiliatePoolRate: 0.60, affiliateAllocationKsh: 576, dvepoShareKsh: 384, status: "paid", itemType: "subscription", customerConfirmed: true, merchantConfirmed: true, paidAt: "2026-10-18T10:00:00.000Z", adjustmentOf: null },
  { id: "COM-1049", orderId: "ORD-2072", referralId: "REF-1045", merchantName: "Safari Supply", merchantPlan: "Growth", orderValueKsh: 6000, purchaseAt: "2026-10-09T15:10:00.000Z", purchaseType: "repeat", commissionRate: 0.12, commissionPoolKsh: 720, affiliatePoolRate: 0.80, affiliateAllocationKsh: 576, dvepoShareKsh: 144, status: "reversed", itemType: "physical", customerConfirmed: true, merchantConfirmed: true, adjustmentOf: null, reversalReason: "Full refund; merchant policy reverses commission", reversedAt: "2026-10-15T10:00:00.000Z" },
  { id: "COM-1048", orderId: "ORD-2066", referralId: "REF-1048", merchantName: "Jirani Home", merchantPlan: "Pro", orderValueKsh: 3200, purchaseAt: "2026-10-05T11:20:00.000Z", purchaseType: "first", commissionRate: 0.15, commissionPoolKsh: 480, affiliatePoolRate: 0.60, affiliateAllocationKsh: 288, dvepoShareKsh: 192, status: "disputed", itemType: "physical", customerConfirmed: true, merchantConfirmed: false, adjustmentOf: null, disputeReason: "Customer reported item not received" },
  { id: "COM-1047", orderId: "ORD-2059", referralId: "REF-1047", merchantName: "Tech Hub Kenya", merchantPlan: "Free", orderValueKsh: 5000, purchaseAt: "2026-09-28T13:05:00.000Z", purchaseType: "repeat", commissionRate: 0.20, commissionPoolKsh: 1000, affiliatePoolRate: 0.80, affiliateAllocationKsh: 800, dvepoShareKsh: 200, status: "paid", itemType: "physical", customerConfirmed: true, merchantConfirmed: true, paidAt: "2026-10-05T10:00:00.000Z", adjustmentOf: null },
  { id: "COM-1046", orderId: "ORD-2043", referralId: "REF-1046", merchantName: "Active Life", merchantPlan: "Starter", orderValueKsh: 2000, purchaseAt: "2026-09-20T07:45:00.000Z", purchaseType: "repeat", commissionRate: 0.16, commissionPoolKsh: 320, affiliatePoolRate: 0.80, affiliateAllocationKsh: 256, dvepoShareKsh: 64, status: "paid", itemType: "physical", customerConfirmed: true, merchantConfirmed: true, adjustmentOf: null, reversalReason: "25% partial refund; KSh 64 reversal recorded", reversedAt: "2026-09-30T10:00:00.000Z" },
];

// Append-only style sample adjustment trail; original commission rows remain intact.
export const commissionAdjustments = [
  { id: "ADJ-3002", commissionId: "COM-1049", type: "full_refund_reversal", amountKsh: 576, occurredAt: "2026-10-15T10:00:00.000Z", note: "Full refund; merchant policy reverses commission" },
  { id: "ADJ-3001", commissionId: "COM-1046", type: "partial_refund_reversal", amountKsh: 64, recoverableKsh: 64, recoveryStatus: "offset_from_future_earnings", occurredAt: "2026-09-30T10:00:00.000Z", note: "25% partial refund; KSh 64 recovery offset from future earnings" },
];

export const payoutHistory = [
  { id: "PAY-0814", paidAt: "2026-10-18T10:00:00.000Z", amountKsh: 576, status: "paid", commissionIds: ["COM-1050"] },
  { id: "PAY-0802", paidAt: "2026-10-05T10:00:00.000Z", amountKsh: 800, status: "paid", commissionIds: ["COM-1047"] },
  { id: "PAY-0797", paidAt: "2026-09-25T10:00:00.000Z", amountKsh: 256, status: "paid", commissionIds: ["COM-1046"] },
];
