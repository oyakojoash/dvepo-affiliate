import { apiRequest } from "../../lib/api.js";

const isRecord = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const pendingProductReferralRequests = new Map();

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

export function createProductReferral(promotionId) {
  if (typeof promotionId !== "string" || !/^[0-9a-fA-F]{24}$/.test(promotionId)) {
    return Promise.reject(new Error("Select a valid promotion to create its referral code."));
  }
  const pending = pendingProductReferralRequests.get(promotionId);
  if (pending) return pending;

  const request = apiRequest("/api/affiliate/referrals", {
    method: "POST",
    body: { promotionId },
  }).then((result) => readReferral(result, "P", ["promotionId", "productId"]));
  pendingProductReferralRequests.set(promotionId, request);
  request.finally(() => {
    if (pendingProductReferralRequests.get(promotionId) === request) pendingProductReferralRequests.delete(promotionId);
  }).catch(() => {});
  return request;
}

export async function retrieveProductReferrals(memberships) {
  const activeMemberships = memberships.filter((membership) =>
    membership?.status === "active" && typeof membership.id === "string" && membership.id,
  );
  const results = await Promise.all(activeMemberships.map(async (membership) => {
    try {
      return { membership, referral: await createProductReferral(membership.id) };
    } catch (error) {
      return { membership, error };
    }
  }));

  return results.reduce((collected, result) => {
    const id = result.membership.id;
    if (result.referral) collected.referrals[id] = result.referral;
    else collected.errors[id] = result.error?.message || "Referral code could not be retrieved.";
    return collected;
  }, { referrals: {}, errors: {} });
}

export async function createRecruitmentReferral() {
  const result = await apiRequest("/api/affiliate/referrals/recruitment", {
    method: "POST",
    body: {},
  });
  return readReferral(result, "R", []);
}
