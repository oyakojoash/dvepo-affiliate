import assert from "node:assert/strict";
import test, { afterEach } from "node:test";
import { createProductReferral, createRecruitmentReferral } from "../src/app/services/referralService.js";
import { getPromotionCatalog, getPromotions, joinPromotion } from "../src/app/services/promotionService.js";

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
});

test("product referral creation uses the promotion-only backend contract and credentials", async () => {
  let request;
  globalThis.fetch = async (url, options) => {
    request = { url: new URL(url), options };
    return new Response(JSON.stringify({ referral: {
      id: "referral-id",
      referralCode: "P-AbCdEf0123456789",
      promotionId: "0123456789abcdef01234567",
      productId: "abcdef0123456789abcdef01",
      status: "active",
    } }), { status: 201, headers: { "Content-Type": "application/json" } });
  };

  const referral = await createProductReferral("0123456789abcdef01234567");
  assert.equal(request.url.pathname, "/api/affiliate/referrals");
  assert.equal(request.options.method, "POST");
  assert.equal(request.options.credentials, "include");
  assert.deepEqual(JSON.parse(request.options.body), { promotionId: "0123456789abcdef01234567" });
  assert.deepEqual(referral, {
    id: "referral-id",
    referralCode: "P-AbCdEf0123456789",
    status: "active",
    promotionId: "0123456789abcdef01234567",
    productId: "abcdef0123456789abcdef01",
  });
});

test("recruitment referral creation remains separate and sends no identity", async () => {
  let request;
  globalThis.fetch = async (url, options) => {
    request = { url: new URL(url), options };
    return new Response(JSON.stringify({ referral: {
      id: "recruitment-id",
      referralCode: "R-ZyXwVu9876543210",
      status: "active",
    } }), { status: 201, headers: { "Content-Type": "application/json" } });
  };

  const referral = await createRecruitmentReferral();
  assert.equal(request.url.pathname, "/api/affiliate/referrals/recruitment");
  assert.equal(request.options.method, "POST");
  assert.equal(request.options.credentials, "include");
  assert.deepEqual(JSON.parse(request.options.body), {});
  assert.deepEqual(referral, { id: "recruitment-id", referralCode: "R-ZyXwVu9876543210", status: "active" });
});

test("referral service rejects invalid promotion identifiers before making a request", async () => {
  let called = false;
  globalThis.fetch = async () => { called = true; throw new Error("unexpected request"); };
  await assert.rejects(createProductReferral("not-an-object-id"), /valid promotion/);
  assert.equal(called, false);
});

test("unauthorized referral responses preserve status for session handling", async () => {
  globalThis.fetch = async () => new Response(JSON.stringify({ message: "Affiliate not authenticated" }), {
    status: 401,
    headers: { "Content-Type": "application/json" },
  });
  await assert.rejects(createRecruitmentReferral(), (error) => error.status === 401 && /not authenticated/i.test(error.message));
});

test("referral service rejects response fields outside the backend creation contract", async () => {
  globalThis.fetch = async () => new Response(JSON.stringify({ referral: {
    id: "referral-id",
    referralCode: "P-AbCdEf0123456789",
    promotionId: "0123456789abcdef01234567",
    productId: "abcdef0123456789abcdef01",
    status: "active",
    affiliateEmail: "private@example.test",
  } }), { status: 201, headers: { "Content-Type": "application/json" } });
  const referral = await createProductReferral("0123456789abcdef01234567");
  assert.equal(Object.hasOwn(referral, "affiliateEmail"), false);
});

test("promotion catalogue sends filters and maps product IDs, merchants, and pagination", async () => {
  let request;
  globalThis.fetch = async (url, options) => {
    request = { url: new URL(url), options };
    return new Response(JSON.stringify({
      items: [{ id: "0123456789abcdef01234567", name: "Product", joined: true, membershipStatus: "active", merchant: { name: "Merchant", storeName: "Store", logo: "/logo.png" } }],
      pagination: { page: 2, limit: 20, total: 21, pages: 2 },
    }), { status: 200, headers: { "Content-Type": "application/json" } });
  };
  const result = await getPromotionCatalog({ page: 2, limit: 20, search: "camera bag", category: "Travel" });
  assert.equal(request.url.pathname, "/api/affiliate/promotions/catalog");
  assert.equal(request.url.searchParams.get("page"), "2");
  assert.equal(request.url.searchParams.get("limit"), "20");
  assert.equal(request.url.searchParams.get("search"), "camera bag");
  assert.equal(request.url.searchParams.get("category"), "Travel");
  assert.equal(request.options.credentials, "include");
  assert.equal(result.products[0].id, "0123456789abcdef01234567");
  assert.equal(result.products[0].merchantName, "Merchant");
  assert.equal(result.products[0].merchantLogo, "http://localhost:5000/logo.png");
  assert.equal(result.products[0].available, true);
  assert.equal(result.products[0].joined, true);
  assert.equal(result.products[0].membershipStatus, "active");
  assert.equal(result.currentPage, 2);
  assert.equal(result.totalPages, 2);
  assert.equal(result.totalResults, 21);
  assert.deepEqual(result.pagination, { page: 2, limit: 20, total: 21, pages: 2 });
});

test("joined promotion listing and join action use their exact backend routes and fields", async () => {
  const requests = [];
  globalThis.fetch = async (url, options) => {
    const parsed = { url: new URL(url), options };
    requests.push(parsed);
    const product = { id: "0123456789abcdef01234567", name: "Product", merchant: { name: "Merchant" } };
    const payload = parsed.options.method === "POST"
      ? { membership: { id: "membership-id", status: "active" }, product }
      : { items: [{ id: "membership-id", status: "active", product }] };
    return new Response(JSON.stringify(payload), { status: 200, headers: { "Content-Type": "application/json" } });
  };

  const memberships = await getPromotions();
  assert.equal(requests[0].url.pathname, "/api/affiliate/promotions");
  assert.equal(requests[0].options.method, "GET");
  assert.equal(requests[0].options.credentials, "include");
  assert.equal(memberships[0].id, "membership-id");
  assert.equal(memberships[0].product.id, "0123456789abcdef01234567");

  const joined = await joinPromotion("0123456789abcdef01234567");
  assert.equal(requests[1].url.pathname, "/api/affiliate/promotions");
  assert.equal(requests[1].options.method, "POST");
  assert.deepEqual(JSON.parse(requests[1].options.body), { productId: "0123456789abcdef01234567" });
  assert.equal(joined.status, "active");
  assert.equal(joined.product.id, "0123456789abcdef01234567");
});

test("product referral creation receives the membership ID while join receives product ID unchanged", async () => {
  const received = [];
  globalThis.fetch = async (url, options) => {
    const parsed = new URL(url);
    const body = JSON.parse(options.body);
    received.push({ path: parsed.pathname, body });
    if (parsed.pathname === "/api/affiliate/promotions") return new Response(JSON.stringify({
      membership: { id: "aaaaaaaaaaaaaaaaaaaaaaaa", status: "active" },
      product: { id: body.productId, name: "Product" },
    }), { status: 201, headers: { "Content-Type": "application/json" } });
    return new Response(JSON.stringify({ referral: {
      id: "referral-id", referralCode: "P-AbCdEf0123456789", promotionId: body.promotionId,
      productId: "0123456789abcdef01234567", status: "active",
    } }), { status: 201, headers: { "Content-Type": "application/json" } });
  };
  const joined = await joinPromotion("0123456789abcdef01234567");
  await createProductReferral(joined.id);
  assert.deepEqual(received, [
    { path: "/api/affiliate/promotions", body: { productId: "0123456789abcdef01234567" } },
    { path: "/api/affiliate/referrals", body: { promotionId: "aaaaaaaaaaaaaaaaaaaaaaaa" } },
  ]);
});
