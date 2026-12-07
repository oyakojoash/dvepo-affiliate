import { test } from "node:test";
import assert from "node:assert/strict";
import { buildProductReferralLink, copyProductReferralLink } from "../src/app/utils/referralLink.js";

test("product referral links use the public Dvepo redirect route", () => {
  assert.equal(buildProductReferralLink("P-yi52MxpH3e5_KkK3"), "https://dvepo.com/r/P-yi52MxpH3e5_KkK3");
});

test("product referral links reject malformed codes", () => {
  assert.throws(() => buildProductReferralLink("R-not-a-product-code"), /valid product referral code/);
});

test("copy helper writes the complete shareable URL to the clipboard", async () => {
  const copied = [];
  const url = await copyProductReferralLink("P-yi52MxpH3e5_KkK3", {
    writeText: async (value) => copied.push(value),
  });
  assert.equal(url, "https://dvepo.com/r/P-yi52MxpH3e5_KkK3");
  assert.deepEqual(copied, [url]);
});
