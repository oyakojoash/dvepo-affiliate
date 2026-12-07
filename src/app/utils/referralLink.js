export function buildProductReferralLink(referralCode) {
  if (typeof referralCode !== "string" || !/^P-[A-Za-z0-9_-]{16}$/.test(referralCode)) {
    throw new Error("A valid product referral code is required.");
  }
  return `https://dvepo.com/r/${encodeURIComponent(referralCode)}`;
}

export async function copyProductReferralLink(referralCode, clipboard = navigator.clipboard) {
  if (!clipboard?.writeText) throw new Error("Clipboard unavailable");
  const url = buildProductReferralLink(referralCode);
  await clipboard.writeText(url);
  return url;
}
