const test = require("node:test");
const assert = require("node:assert/strict");
const { createPaymentAttempt, applyVerifiedPaymentProviderEvent } = require("../dist/integrations/payment-orchestration-policy");
const future = new Date(Date.now() + 60 * 60_000).toISOString();
const valid = {
  attemptId: "attempt-001", tenantId: "tenant-a", invoiceId: "invoice-001",
  providerAdapterId: "payments.acme", idempotencyKey: "6ba7b810-9dad-41d1-80b4-00c04fd430c8",
  amountMinor: 12500, currency: "EUR", expiresAt: future
};
function event(overrides = {}) {
  return {
    eventId: "6ba7b811-9dad-41d1-80b4-00c04fd430c8", tenantId: "tenant-a",
    providerAdapterId: "payments.acme", attemptId: "attempt-001",
    providerReference: "provider-ref-001", eventType: "pending",
    occurredAt: new Date().toISOString(), verificationReference: "webhook-verification-001",
    ...overrides
  };
}
test("creates an immutable bounded payment intent without claiming payment", () => {
  const attempt = createPaymentAttempt(valid);
  assert.equal(attempt.status, "created");
  assert.equal(attempt.amountMinor, 12500);
  assert.equal(attempt.currency, "EUR");
  assert(Object.isFrozen(attempt));
  assert(Object.isFrozen(attempt.eventIds));
});
test("rejects unsafe amounts, malformed currencies, secrets and unknown fields", () => {
  assert.throws(() => createPaymentAttempt({ ...valid, amountMinor: 0 }), TypeError);
  assert.throws(() => createPaymentAttempt({ ...valid, amountMinor: 1.5 }), TypeError);
  assert.throws(() => createPaymentAttempt({ ...valid, currency: "eur" }), TypeError);
  assert.throws(() => createPaymentAttempt({ ...valid, accessToken: "secret" }), TypeError);
});
test("requires a UUID idempotency key and future UTC expiry", () => {
  assert.throws(() => createPaymentAttempt({ ...valid, idempotencyKey: "not-a-uuid" }), TypeError);
  assert.throws(() => createPaymentAttempt({ ...valid, expiresAt: new Date(Date.now() - 1000).toISOString() }), TypeError);
});
test("accepts a verified pending event then a verified success event", () => {
  const attempt = createPaymentAttempt(valid);
  const pending = applyVerifiedPaymentProviderEvent(attempt, event());
  assert.equal(pending.status, "pending");
  const success = applyVerifiedPaymentProviderEvent(pending, event({
    eventId: "6ba7b812-9dad-41d1-80b4-00c04fd430c8", eventType: "succeeded"
  }));
  assert.equal(success.status, "succeeded");
  assert.equal(success.providerReference, "provider-ref-001");
  assert.equal(success.eventIds.length, 2);
});
test("returns the same state for a duplicate provider event identifier", () => {
  const attempt = createPaymentAttempt(valid);
  const pending = applyVerifiedPaymentProviderEvent(attempt, event());
  assert.equal(applyVerifiedPaymentProviderEvent(pending, event()), pending);
});
test("rejects cross-tenant, cross-provider and cross-attempt callbacks", () => {
  const attempt = createPaymentAttempt(valid);
  assert.throws(() => applyVerifiedPaymentProviderEvent(attempt, event({ tenantId: "tenant-b" })), /does not belong/);
  assert.throws(() => applyVerifiedPaymentProviderEvent(attempt, event({ providerAdapterId: "payments.other" })), /does not belong/);
  assert.throws(() => applyVerifiedPaymentProviderEvent(attempt, event({ attemptId: "attempt-other" })), /does not belong/);
});
test("allows non-success outcomes without a provider reference and requires one for success", () => {
  const attempt = createPaymentAttempt(valid);
  const failed = applyVerifiedPaymentProviderEvent(attempt, event({ eventType: "failed", providerReference: undefined }));
  assert.equal(failed.status, "failed");
  assert.equal(failed.providerReference, undefined);
  assert.throws(() => applyVerifiedPaymentProviderEvent(attempt, event({ eventType: "succeeded", providerReference: undefined })), /provider reference is required/);
  assert.throws(() => applyVerifiedPaymentProviderEvent(attempt, event({ eventType: "succeeded", providerReference: "" })), /provider reference is required/);
});

test("prevents terminal state reversal", () => {
  const attempt = createPaymentAttempt(valid);
  const failed = applyVerifiedPaymentProviderEvent(attempt, event({ eventType: "failed" }));
  assert.throws(() => applyVerifiedPaymentProviderEvent(failed, event({
    eventId: "6ba7b812-9dad-41d1-80b4-00c04fd430c8", eventType: "succeeded"
  })), /terminal/);

});
test("does not accept payment confirmation after expiry", () => {
  const attempt = createPaymentAttempt({ ...valid, expiresAt: new Date(Date.now() + 1000).toISOString() });
  assert.throws(() => applyVerifiedPaymentProviderEvent(attempt, event({
    eventType: "succeeded", occurredAt: new Date(Date.now() + 5000).toISOString()
  })), /after attempt expiry/);
});
