import assert from "node:assert/strict";
import test, { afterEach } from "node:test";
import { formatFinancialAmount, getAffiliateFinancials, requestAffiliatePayout } from "../src/app/services/commissionService.js";

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
});

test("financials use the authenticated backend endpoint and preserve its response values", async () => {
  let request;
  const payload = {
    summary: { pendingKsh: 120.25, availableKsh: 500, payoutPendingKsh: 0, paidKsh: 250, refundedKsh: 10, recoveryBalanceKsh: 0 },
    earnings: [{ _id: "earning-1", payableAmountKsh: 120.25, status: "pending" }],
    payouts: [{ _id: "payout-1", amountKsh: 250, status: "paid" }],
  };
  globalThis.fetch = async (url, options) => {
    request = { url: new URL(url), options };
    return new Response(JSON.stringify(payload), { status: 200, headers: { "Content-Type": "application/json" } });
  };

  const result = await getAffiliateFinancials();
  assert.equal(request.url.pathname, "/api/affiliate/financials");
  assert.equal(request.options.method, "GET");
  assert.equal(request.options.credentials, "include");
  assert.deepEqual(result, payload);
});

test("empty financial history is returned as empty earnings and payout lists", async () => {
  globalThis.fetch = async () => new Response(JSON.stringify({
    summary: { pendingKsh: 0, availableKsh: 0, payoutPendingKsh: 0, paidKsh: 0, refundedKsh: 0, recoveryBalanceKsh: 0 },
    earnings: [], payouts: [],
  }), { status: 200 });

  assert.deepEqual(await getAffiliateFinancials(), {
    summary: { pendingKsh: 0, availableKsh: 0, payoutPendingKsh: 0, paidKsh: 0, refundedKsh: 0, recoveryBalanceKsh: 0 },
    earnings: [], payouts: [],
  });
});

test("failed and unauthenticated financial requests preserve status for UI handling", async () => {
  globalThis.fetch = async () => new Response(JSON.stringify({ message: "Affiliate not authenticated" }), { status: 401 });
  await assert.rejects(getAffiliateFinancials(), (error) => error.status === 401 && /not authenticated/i.test(error.message));

  globalThis.fetch = async () => new Response(JSON.stringify({ message: "Service unavailable" }), { status: 503 });
  await assert.rejects(getAffiliateFinancials(), (error) => error.status === 503 && /unavailable/i.test(error.message));
});

test("missing response collections and optional record fields are safe", async () => {
  globalThis.fetch = async () => new Response(JSON.stringify({ earnings: [{ _id: "earning-2" }], payouts: [{}] }), { status: 200 });
  const result = await getAffiliateFinancials();
  assert.deepEqual(result, { summary: {}, earnings: [{ _id: "earning-2" }], payouts: [{}] });
  assert.equal(formatFinancialAmount(result.earnings[0].payableAmountKsh), "—");
});

test("KSh formatting keeps backend amounts intact and handles missing values", () => {
  assert.equal(formatFinancialAmount(1234.5), "KSh 1,234.5");
  assert.equal(formatFinancialAmount(1234.567), "KSh 1,234.57");
  assert.equal(formatFinancialAmount(undefined), "—");
  assert.equal(formatFinancialAmount(Number.NaN), "—");
});

test("payout request sends amountKsh and the backend-required idempotency header", async () => {
  let request;
  const payout = { _id: "payout-1", amountKsh: 500, status: "pending" };
  globalThis.fetch = async (url, options) => {
    request = { url: new URL(url), options };
    return new Response(JSON.stringify({ payout }), { status: 202 });
  };

  assert.deepEqual(await requestAffiliatePayout(500, "payout-key-00000001"), payout);
  assert.equal(request.url.pathname, "/api/affiliate/financials/payouts");
  assert.equal(request.options.method, "POST");
  assert.equal(request.options.credentials, "include");
  assert.equal(request.options.headers.get("Idempotency-Key"), "payout-key-00000001");
  assert.deepEqual(JSON.parse(request.options.body), { amountKsh: 500 });
});

test("payout validation errors are surfaced without inventing eligibility", async () => {
  globalThis.fetch = async () => new Response(JSON.stringify({ message: "Payout amount must be a positive whole KSh amount" }), { status: 400 });
  await assert.rejects(requestAffiliatePayout(0, "payout-key-invalid-01"), (error) => error.status === 400 && /positive whole KSh/i.test(error.message));

  globalThis.fetch = async () => new Response(JSON.stringify({ message: "Payout amount exceeds your available balance" }), { status: 400 });
  await assert.rejects(requestAffiliatePayout(5000, "payout-key-balance-01"), (error) => error.status === 400 && /available balance/i.test(error.message));
});

test("duplicate payout retries send the same idempotency key and accept backend status", async () => {
  const requests = [];
  const payout = { _id: "payout-existing", amountKsh: 300, status: "pending" };
  globalThis.fetch = async (_url, options) => {
    requests.push(options.headers.get("Idempotency-Key"));
    return new Response(JSON.stringify({ payout }), { status: 202 });
  };

  const first = await requestAffiliatePayout(300, "payout-key-repeat-01");
  const retry = await requestAffiliatePayout(300, "payout-key-repeat-01");
  assert.deepEqual(requests, ["payout-key-repeat-01", "payout-key-repeat-01"]);
  assert.equal(first._id, retry._id);
  assert.equal(retry.status, "pending");
});

test("payout network failures are surfaced for explicit retry", async () => {
  globalThis.fetch = async () => { throw new Error("connection dropped"); };
  await assert.rejects(requestAffiliatePayout(250, "payout-key-network-01"), /Unable to reach the server/);
});

test("expired payout sessions preserve 401 for authentication handling", async () => {
  globalThis.fetch = async () => new Response(JSON.stringify({ message: "Affiliate not authenticated" }), { status: 401 });
  await assert.rejects(requestAffiliatePayout(250, "payout-key-session-01"), (error) => error.status === 401 && /not authenticated/i.test(error.message));
});

test("financial refresh reads the payout record returned by the backend", async () => {
  const calls = [];
  const payout = { _id: "payout-refreshed", amountKsh: 400, status: "pending" };
  globalThis.fetch = async (url, options) => {
    const parsedUrl = new URL(url);
    calls.push(parsedUrl.pathname);
    if (options.method === "POST") return new Response(JSON.stringify({ payout }), { status: 202 });
    return new Response(JSON.stringify({ summary: { availableKsh: 0, payoutPendingKsh: 400 }, earnings: [], payouts: [payout] }), { status: 200 });
  };

  await requestAffiliatePayout(400, "payout-key-refresh-01");
  const refreshed = await getAffiliateFinancials();
  assert.deepEqual(calls, ["/api/affiliate/financials/payouts", "/api/affiliate/financials"]);
  assert.deepEqual(refreshed.payouts, [payout]);
});
