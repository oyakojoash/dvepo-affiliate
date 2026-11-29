import { apiRequest } from "../../lib/api.js";

function mapAffiliate(affiliate) {
  if (!affiliate || typeof affiliate !== "object" ||
    typeof affiliate.id !== "string" || typeof affiliate.name !== "string" ||
    typeof affiliate.email !== "string" || typeof affiliate.status !== "string") {
    throw new Error("The affiliate profile response was invalid.");
  }
  return {
    id: affiliate.id,
    name: affiliate.name,
    email: affiliate.email,
    phone: typeof affiliate.phone === "string" ? affiliate.phone : "",
    status: affiliate.status,
    createdAt: affiliate.createdAt ?? null,
    updatedAt: affiliate.updatedAt ?? null,
  };
}

export async function getAffiliate() {
  const result = await apiRequest("/api/affiliate-auth/me");
  return mapAffiliate(result.affiliate);
}

export async function updateAffiliateProfile(changes) {
  if (!changes || typeof changes !== "object" || Array.isArray(changes)) {
    throw new Error("A valid profile update is required.");
  }
  const fields = Object.keys(changes);
  if (fields.length === 0 || fields.some((field) => !["name", "phone"].includes(field))) {
    throw new Error("Only name and phone can be updated.");
  }
  const result = await apiRequest("/api/affiliate-auth/me", { method: "PATCH", body: changes });
  return mapAffiliate(result.affiliate);
}

export function replaceAuthenticatedAffiliate(current, updated) {
  if (!current || !updated || current.id !== updated.id) {
    throw new Error("The profile response did not match the authenticated account.");
  }
  return updated;
}

export async function updateAuthenticatedAffiliate(current, changes, update = updateAffiliateProfile) {
  const updated = await update(changes);
  return replaceAuthenticatedAffiliate(current, updated);
}
