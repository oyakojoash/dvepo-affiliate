// Attribution and commission lifecycles are separate: only attributed orders
// can produce a commission record.
export const referrals = [
  { id: "REF-1048", promotionId: "PROMO-001", productId: "PROD-001", merchantId: "MER-001", orderValueKsh: 8000, attributionStatus: "attributed", occurredAt: "2026-10-20T07:42:00.000Z", attributedAt: "2026-10-20T07:43:00.000Z" },
  { id: "REF-1047", promotionId: "PROMO-002", productId: "PROD-002", merchantId: "MER-002", orderValueKsh: 7400, attributionStatus: "attributed", occurredAt: "2026-10-19T06:15:00.000Z", attributedAt: "2026-10-19T06:18:00.000Z" },
  { id: "REF-1046", promotionId: "PROMO-003", productId: "PROD-003", merchantId: "MER-003", orderValueKsh: 9600, attributionStatus: "attributed", occurredAt: "2026-10-18T13:20:00.000Z", attributedAt: "2026-10-18T13:22:00.000Z" },
  { id: "REF-1045", promotionId: "PROMO-004", productId: "PROD-004", merchantId: "MER-004", orderValueKsh: 6000, attributionStatus: "attributed", occurredAt: "2026-10-17T09:05:00.000Z", attributedAt: "2026-10-17T09:10:00.000Z" },
  { id: "REF-1044", promotionId: "PROMO-001", productId: "PROD-001", merchantId: "MER-001", orderValueKsh: null, attributionStatus: "unattributed", occurredAt: "2026-10-16T15:30:00.000Z", attributedAt: null },
];
