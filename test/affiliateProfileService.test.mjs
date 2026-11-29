import assert from "node:assert/strict";
import test, { afterEach } from "node:test";
import { getAffiliate, updateAffiliateProfile, updateAuthenticatedAffiliate } from "../src/app/services/affiliateService.js";

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
});

test("profile retrieval uses the authenticated /me endpoint and maps the safe account", async () => {
  let request;
  globalThis.fetch = async (url, options) => {
    request = { url: new URL(url), options };
    return new Response(JSON.stringify({ affiliate: {
      id: "affiliate-1", name: "A. Affiliate", email: "affiliate@example.test", phone: "+254712345678",
      status: "active", createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-02T00:00:00.000Z",
      passwordHash: "must-not-be-mapped",
    } }), { status: 200, headers: { "Content-Type": "application/json" } });
  };

  const affiliate = await getAffiliate();
  assert.equal(request.url.pathname, "/api/affiliate-auth/me");
  assert.equal(request.options.credentials, "include");
  assert.deepEqual(affiliate, {
    id: "affiliate-1", name: "A. Affiliate", email: "affiliate@example.test", phone: "+254712345678",
    status: "active", createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-02T00:00:00.000Z",
  });
});

test("profile update sends only name and phone and maps the returned account", async () => {
  let request;
  globalThis.fetch = async (url, options) => {
    request = { url: new URL(url), options };
    return new Response(JSON.stringify({ affiliate: {
      id: "affiliate-1", name: "Updated Name", email: "affiliate@example.test", phone: "+254700000001", status: "active",
    } }), { status: 200, headers: { "Content-Type": "application/json" } });
  };

  const affiliate = await updateAffiliateProfile({ name: "Updated Name", phone: "+254700000001" });
  assert.equal(request.url.pathname, "/api/affiliate-auth/me");
  assert.equal(request.options.method, "PATCH");
  assert.equal(request.options.credentials, "include");
  assert.deepEqual(JSON.parse(request.options.body), { name: "Updated Name", phone: "+254700000001" });
  assert.equal(affiliate.name, "Updated Name");
  assert.equal(affiliate.phone, "+254700000001");
});

test("profile update rejects server errors and leaves authenticated profile unchanged", async () => {
  const current = { id: "affiliate-1", name: "Current Name", phone: "" };
  globalThis.fetch = async () => new Response(JSON.stringify({ message: "Invalid phone" }), {
    status: 400, headers: { "Content-Type": "application/json" },
  });
  await assert.rejects(updateAuthenticatedAffiliate(current, { name: "New Name", phone: "bad" }), /Invalid phone/);
  assert.deepEqual(current, { id: "affiliate-1", name: "Current Name", phone: "" });
});

test("context profile synchronization replaces the current affiliate only after a successful update", async () => {
  const current = { id: "affiliate-1", name: "Old Name", email: "affiliate@example.test", phone: "" };
  const updated = { ...current, name: "New Name", phone: "+254712345678" };
  const result = await updateAuthenticatedAffiliate(current, { name: updated.name, phone: updated.phone }, async () => updated);
  assert.equal(result, updated);
  assert.equal(result.id, current.id);
  assert.equal(result.name, "New Name");
  assert.equal(result.phone, "+254712345678");
  await assert.rejects(updateAuthenticatedAffiliate(current, {}, async () => ({ ...updated, id: "another-affiliate" })), /did not match the authenticated account/);
});

test("frontend rejects protected profile fields before sending a request", async () => {
  let called = false;
  globalThis.fetch = async () => { called = true; throw new Error("unexpected request"); };
  await assert.rejects(updateAffiliateProfile({ email: "changed@example.test" }), /Only name and phone/);
  await assert.rejects(updateAffiliateProfile({ affiliateId: "another-affiliate", name: "Name" }), /Only name and phone/);
  assert.equal(called, false);
});
