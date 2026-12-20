const test = require("node:test");
const assert = require("node:assert/strict");
const { createPaymentReceipt } = require("../dist/finance/payment-receipt-policy");

const valid = {
  receiptId: "receipt-2026-001", paymentId: "payment-2001",
  accountReference: "student-account-9", receiptNumber: "ULMS-2026-0001",
  amountMinor: 125000, currency: "EUR", settlementStatus: "settled",
  settlementVerified: true, settledAt: "2026-12-20T09:00:00Z",
  issuedAt: "2026-12-20T09:00:02Z", providerReference: "provider-ref-001",
  idempotencyKey: "receipt:payment-2001"
};

test("creates immutable receipt only for verified settled payment", () => {
  const receipt = createPaymentReceipt(valid);
  assert.equal(receipt.schemaVersion, 1);
  assert.equal(receipt.amountMinor, 125000);
  assert.equal(Object.isFrozen(receipt), true);
  assert.equal("settlementVerified" in receipt, false);
});

test("rejects pending, failed or unverified payments", () => {
  assert.throws(() => createPaymentReceipt({ ...valid, settlementStatus: "pending" }), TypeError);
  assert.throws(() => createPaymentReceipt({ ...valid, settlementVerified: false }), TypeError);
});

test("validates amount, currency and identifiers", () => {
  assert.throws(() => createPaymentReceipt({ ...valid, amountMinor: 0 }), TypeError);
  assert.throws(() => createPaymentReceipt({ ...valid, amountMinor: Number.MAX_SAFE_INTEGER + 1 }), TypeError);
  assert.throws(() => createPaymentReceipt({ ...valid, currency: "eur" }), TypeError);
  assert.throws(() => createPaymentReceipt({ ...valid, paymentId: "../payment" }), TypeError);
});

test("requires valid settlement and issue times in chronological order", () => {
  assert.throws(() => createPaymentReceipt({ ...valid, settledAt: "not-a-date" }), TypeError);
  assert.throws(() => createPaymentReceipt({ ...valid, issuedAt: "2026-12-20T08:59:59Z" }), TypeError);
  assert.throws(() => createPaymentReceipt({ ...valid, settledAt: "2026-02-30T09:00:00Z" }), TypeError);
});

test("rejects unapproved payment data and secret-bearing fields", () => {
  assert.throws(() => createPaymentReceipt({ ...valid, cardNumber: "4111111111111111" }), TypeError);
  assert.throws(() => createPaymentReceipt({ ...valid, providerSecret: "secret" }), TypeError);
  assert.throws(() => createPaymentReceipt({ ...valid, tenantId: "tenant-1" }), TypeError);
  assert.throws(() => createPaymentReceipt(null), TypeError);
});
