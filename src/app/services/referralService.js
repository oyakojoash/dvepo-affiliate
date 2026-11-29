import { apiRequest } from "../../lib/api.js";

const isRecord = (value) => value !== null && typeof value === "object" && !Array.isArray(value);

function readReferral(result, prefix, fields) {
  const referral = result?.referral;
  if (!isRecord(referral) || typeof referral.id !== "string" || !referral.id ||
      typeof referral.referralCode !== "string" || !new RegExp(`^${prefix}-[A-Za-z0-9_-]{16}$`).test(referral.referralCode) ||
      typeof referral.status !== "string" || !["active", "disabled"].includes(referral.status) ||
      fields.some((field) => typeof referral[field] !== "string" || !referral[field])) {
    throw new Error("The referral response was invalid.");
  }
  return Object.fromEntries(["id", "referralCode", "status", ...fields].map((field) => [field, referral[field]]));
}

export async function createProductReferral(promotionId) {
  if (typeof promotionId !== "string" || !/^[0-9a-fA-F]{24}$/.test(promotionId)) {
    throw new Error("Select a valid promotion to create its referral code.");
  }
  const result = await apiRequest("/api/affiliate/referrals", {
    method: "POST",
    body: { promotionId },
  });
  return readReferral(result, "P", ["promotionId", "productId"]);
}

export async function createRecruitmentReferral() {
  const result = await apiRequest("/api/affiliate/referrals/recruitment", {
    method: "POST",
    body: {},
  });
  return readReferral(result, "R", []);
}
