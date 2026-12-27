const test = require("node:test");
const assert = require("node:assert/strict");
const {
  createPaymentAttemptPolicy,
  validateProviderPaymentOutcome
} = require("../dist/finance/payment-attempt-policy");

const input = {
  paymentId: "payment-001",
  invoiceId: "invoice-001",
  providerId: "provider-demo",
  idempotencyKey: "payment-request-000001",
  amountMinor: 12500,
  currency: "EUR",
  description: "Semester tuition"
};
const current = {
  paymentId: input.paymentId,
  providerId: input.providerId,
  amountMinor: input.amountMinor,
  currency: input.currency,
  status: "initiated"
};
const outcome = (status = "succeeded", extra = {}) => ({
  providerId: input.providerId,
  providerReference: "provider-tx-001",
  status,
  amountMinor: input.amountMinor,
  currency: input.currency,
  ...extra
});

test("creates an immutable provider-neutral payment intent in minor units", () => {
  const attempt = createPaymentAttemptPolicy(input);
  assert.equal(attempt.schemaVersion, 1);
  assert.equal(attempt.amountMinor, 12500);
  assert.equal(attempt.currency, "EUR");
  assert.equal(attempt.status, "initiated");
  assert.equal(Object.isFrozen(attempt), true);
});

test("rejects caller-supplied tenant, account, identity, authorization and ledger fields", () => {
  for (const key of ["tenantId", "accountId", "studentId", "userId", "status", "roles", "permissions", "ledgerEntryId"]) {
    assert.throws(() => createPaymentAttemptPolicy({ ...input, [key]: "untrusted" }), TypeError);
  }
});

test("rejects invalid identifiers, idempotency key, amount, currency and description", () => {
  assert.throws(() => createPaymentAttemptPolicy({ ...input, paymentId: "../other" }), TypeError);
  assert.throws(() => createPaymentAttemptPolicy({ ...input, idempotencyKey: "short" }), TypeError);
  assert.throws(() => createPaymentAttemptPolicy({ ...input, amountMinor: 0 }), TypeError);
  assert.throws(() => createPaymentAttemptPolicy({ ...input, amountMinor: Number.MAX_SAFE_INTEGER + 1 }), TypeError);
  assert.throws(() => createPaymentAttemptPolicy({ ...input, currency: "eur" }), TypeError);
  assert.throws(() => createPaymentAttemptPolicy({ ...input, currency: "ZZZ" }), TypeError);
  assert.throws(() => validateProviderPaymentOutcome(current, outcome("succeeded", { currency: "ZZZ" })), /currency/);
  assert.throws(() => createPaymentAttemptPolicy({ ...input, description: " " }), TypeError);
  assert.throws(() => createPaymentAttemptPolicy({ ...input, extra: true }), TypeError);
});

test("accepts a matching normalized provider success transition", () => {
  const result = validateProviderPaymentOutcome(current, outcome());
  assert.equal(result.status, "succeeded");
  assert.equal(result.providerReference, "provider-tx-001");
  assert.equal(Object.isFrozen(result), true);
});

test("rejects provider, amount, currency and reference mismatches", () => {
  assert.throws(() => validateProviderPaymentOutcome(current, outcome("succeeded", { providerId: "other-provider" })), /Provider identity/);
  assert.throws(() => validateProviderPaymentOutcome(current, outcome("succeeded", { amountMinor: 12499 })), /amount/);
  assert.throws(() => validateProviderPaymentOutcome(current, outcome("succeeded", { currency: "USD" })), /currency/);
  assert.throws(() => validateProviderPaymentOutcome(current, outcome("succeeded", { providerReference: "../bad" })), TypeError);
});

test("enforces terminal and refund transitions and immutable provider reference", () => {
  assert.throws(() => validateProviderPaymentOutcome({ ...current, status: "failed" }, outcome()), /transition/);
  assert.throws(() => validateProviderPaymentOutcome({ ...current, status: "cancelled" }, outcome()), /transition/);
  assert.throws(() => validateProviderPaymentOutcome({ ...current, status: "succeeded", providerReference: "other-tx" }, outcome("refunded")), /reference/);
  assert.equal(validateProviderPaymentOutcome({ ...current, status: "succeeded" }, outcome("refunded")).status, "refunded");
});

test("rejects accessors without invoking payment or provider getters", () => {
  let reads = 0;
  const hostileIntent = { ...input };
  Object.defineProperty(hostileIntent, "amountMinor", { enumerable: true, get() { reads += 1; return input.amountMinor; } });
  assert.throws(() => createPaymentAttemptPolicy(hostileIntent), TypeError);
  const hostileOutcome = outcome();
  Object.defineProperty(hostileOutcome, "amountMinor", { enumerable: true, get() { reads += 1; return input.amountMinor; } });
  assert.throws(() => validateProviderPaymentOutcome(current, hostileOutcome), TypeError);
  assert.equal(reads, 0);
});
test("rejects symbols, hidden fields and proxy-backed state/outcomes", () => {
  assert.throws(() => createPaymentAttemptPolicy({ ...input, [Symbol("hidden")]: true }), /symbol fields/);
  const hidden = { ...input };
  Object.defineProperty(hidden, "extra", { value: true });
  assert.throws(() => createPaymentAttemptPolicy(hidden), /enumerable data properties/);
  assert.throws(() => createPaymentAttemptPolicy(new Proxy(input, { ownKeys() { throw new Error("trap"); } })), /safely inspected/);
  assert.throws(() => validateProviderPaymentOutcome(new Proxy(current, { getPrototypeOf() { throw new Error("trap"); } }), outcome()), /safely inspected/);
  assert.throws(() => validateProviderPaymentOutcome(current, new Proxy(outcome(), { ownKeys() { throw new Error("trap"); } })), /safely inspected/);
});
test("rejects proxy descriptor spoofing rather than trusting a synthetic snapshot", () => {
  const hostile = new Proxy({ ...input }, {
    getOwnPropertyDescriptor(target, key) {
      const descriptor = Reflect.getOwnPropertyDescriptor(target, key);
      if (key === "paymentId" && descriptor) return { ...descriptor, value: "attacker-payment" };
      return descriptor;
    }
  });
  assert.throws(() => createPaymentAttemptPolicy(hostile), /safely inspected/);
});
