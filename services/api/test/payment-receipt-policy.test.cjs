const test = require("node:test");
const assert = require("node:assert/strict");
const { createVerifiedPaymentReceipt } = require("../dist/finance/payment-receipt-policy");

const valid = {
  receiptId: "receipt-001",
  receiptNumber: "ULMS/2026/0001",
  tenantId: "tenant-a",
  invoiceId: "invoice-001",
  paymentAttemptId: "attempt-001",
  issuerReference: "institution-01",
  amountMinor: 12500,
  currency: "EUR",
  issuedAt: "2026-12-22T10:15:00.000Z",
  settlement: {
    status: "succeeded",
    providerReference: "provider-ref-001",
    providerEventId: "6ba7b811-9dad-41d1-80b4-00c04fd430c8",
    verificationReference: "webhook-verification-001",
    settledAt: "2026-12-22T10:14:00.000Z"
  }
};

test("creates an immutable receipt only from successful settlement evidence", () => {
  const receipt = createVerifiedPaymentReceipt(valid);
  assert.equal(receipt.schemaVersion, 1);
  assert.equal(receipt.status, "issued");
  assert.equal(receipt.amountMinor, 12500);
  assert.equal(receipt.currency, "EUR");
  assert.equal(receipt.settlement.status, "succeeded");
  assert.equal(Object.isFrozen(receipt), true);
  assert.equal(Object.isFrozen(receipt.settlement), true);
});

test("rejects pending, failed and cancelled payment evidence", () => {
  for (const status of ["created", "pending", "failed", "cancelled", "expired"]) {
    assert.throws(() => createVerifiedPaymentReceipt({
      ...valid, settlement: { ...valid.settlement, status }
    }), /succeeded payment/);
  }
});

test("requires valid identifiers, receipt number and provider provenance", () => {
  assert.throws(() => createVerifiedPaymentReceipt({ ...valid, tenantId: "../other" }), TypeError);
  assert.throws(() => createVerifiedPaymentReceipt({ ...valid, receiptNumber: "" }), TypeError);
  assert.throws(() => createVerifiedPaymentReceipt({
    ...valid, settlement: { ...valid.settlement, providerEventId: "not-a-uuid" }
  }), TypeError);
  assert.throws(() => createVerifiedPaymentReceipt({
    ...valid, settlement: { ...valid.settlement, verificationReference: "" }
  }), TypeError);
});

test("rejects unsafe monetary values and malformed currencies", () => {
  for (const amountMinor of [0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1]) {
    assert.throws(() => createVerifiedPaymentReceipt({ ...valid, amountMinor }), TypeError);
  }
  assert.throws(() => createVerifiedPaymentReceipt({ ...valid, currency: "eur" }), TypeError);
  assert.throws(() => createVerifiedPaymentReceipt({ ...valid, currency: "ZZZ" }), TypeError);
});

test("requires canonical valid UTC timestamps and issue time after settlement", () => {
  assert.throws(() => createVerifiedPaymentReceipt({
    ...valid, issuedAt: "2026-12-22T10:13:00.000Z"
  }), /before the verified settlement/);
  assert.throws(() => createVerifiedPaymentReceipt({
    ...valid, issuedAt: "2026-02-30T10:15:00.000Z"
  }), TypeError);
  assert.throws(() => createVerifiedPaymentReceipt({
    ...valid, issuedAt: "2026-12-22T10:15:00Z"
  }), /canonical UTC timestamp/);
  assert.throws(() => createVerifiedPaymentReceipt({
    ...valid, issuedAt: "2026-12-22T10:15:00.0Z"
  }), /canonical UTC timestamp/);
  assert.throws(() => createVerifiedPaymentReceipt({
    ...valid, settlement: { ...valid.settlement, settledAt: "2026-12-22" }
  }), TypeError);
});

test("rejects unknown fields and sensitive data in receipt input", () => {
  assert.throws(() => createVerifiedPaymentReceipt({ ...valid, cardNumber: "4111111111111111" }), /unsupported/);
  assert.throws(() => createVerifiedPaymentReceipt({ ...valid, accessToken: "secret" }), /unsupported/);
  assert.throws(() => createVerifiedPaymentReceipt(null), TypeError);
});

test("rejects accessor-backed input rather than executing getters", () => {
  const input = { ...valid };
  Object.defineProperty(input, "tenantId", { enumerable: true, get() { throw new Error("getter executed"); } });
  assert.throws(() => createVerifiedPaymentReceipt(input), /accessor-backed/);
});


test("rejects proxy-backed receipt and settlement objects without invoking proxy traps", () => {
  const throwingProxy = value => new Proxy(value, {
    getPrototypeOf() { throw new Error("proxy trap executed"); },
    ownKeys() { throw new Error("proxy trap executed"); }
  });
  assert.throws(() => createVerifiedPaymentReceipt(throwingProxy(valid)), /plain object/);
  assert.throws(() => createVerifiedPaymentReceipt({
    ...valid,
    settlement: throwingProxy(valid.settlement)
  }), /settlement evidence is required/);
});


test("rejects revoked receipt and settlement proxies without throwing", () => {
  const receipt = Proxy.revocable({ ...valid }, {});
  const settlement = Proxy.revocable({ ...valid.settlement }, {});
  receipt.revoke();
  settlement.revoke();
  assert.throws(() => createVerifiedPaymentReceipt(receipt.proxy), /plain object/);
  assert.throws(() => createVerifiedPaymentReceipt({ ...valid, settlement: settlement.proxy }), /settlement evidence is required/);
});
