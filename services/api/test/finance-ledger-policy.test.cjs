const test = require("node:test");
const assert = require("node:assert/strict");
const { createBalancedLedgerEntry } = require("../dist/finance/ledger-policy");

const tenantId = "tenant-university-01";
const balanced = () => ({
  idempotencyKey: "invoice-2026-000001",
  postings: [
    { accountId: "student-receivable", side: "debit", amountMinor: 12500, currency: "EUR", memo: " Tuition " },
    { accountId: "tuition-income", side: "credit", amountMinor: 12500, currency: "EUR" }
  ]
});

test("creates a balanced tenant-bound entry using integer minor units", () => {
  const result = createBalancedLedgerEntry(balanced(), tenantId);
  assert.equal(result.tenantId, tenantId);
  assert.equal(result.currency, "EUR");
  assert.equal(result.debitTotalMinor, 12500);
  assert.equal(result.creditTotalMinor, 12500);
  assert.equal(result.postings[0].memo, "Tuition");
});

test("freezes the normalized entry and nested postings", () => {
  const result = createBalancedLedgerEntry(balanced(), tenantId);
  assert.equal(Object.isFrozen(result), true);
  assert.equal(Object.isFrozen(result.postings), true);
  assert.equal(Object.isFrozen(result.postings[0]), true);
});

test("rejects unbalanced entries", () => {
  const input = balanced();
  input.postings[1].amountMinor = 12499;
  assert.throws(() => createBalancedLedgerEntry(input, tenantId), /not balanced/);
});

test("rejects floating-point, zero, negative and unsafe amounts", () => {
  for (const amountMinor of [12.5, 0, -1, Number.MAX_SAFE_INTEGER + 1]) {
    const input = balanced();
    input.postings[0].amountMinor = amountMinor;
    input.postings[1].amountMinor = amountMinor;
    assert.throws(() => createBalancedLedgerEntry(input, tenantId), /positive safe integers/);
  }
});

test("rejects mixed currencies and malformed currency-code shapes", () => {
  const mixed = balanced();
  mixed.postings[1].currency = "USD";
  assert.throws(() => createBalancedLedgerEntry(mixed, tenantId), /mix currencies/);
  const malformed = balanced();
  malformed.postings[0].currency = "EU";
  assert.throws(() => createBalancedLedgerEntry(malformed, tenantId), /three-letter uppercase/);
});

test("allows multiple lines for one account while preserving double-entry balance", () => {
  const input = {
    idempotencyKey: "invoice-2026-split",
    postings: [
      { accountId: "student-receivable", side: "debit", amountMinor: 7000, currency: "EUR" },
      { accountId: "student-receivable", side: "debit", amountMinor: 5500, currency: "EUR" },
      { accountId: "tuition-income", side: "credit", amountMinor: 12500, currency: "EUR" }
    ]
  };
  const result = createBalancedLedgerEntry(input, tenantId);
  assert.equal(result.debitTotalMinor, 12500);
  assert.equal(result.postings.length, 3);
});

test("rejects invalid tenant identifiers, idempotency keys and posting counts", () => {
  assert.throws(() => createBalancedLedgerEntry(balanced(), "bad tenant"), /trustedTenantId/);
  assert.throws(() => createBalancedLedgerEntry(balanced(), undefined), /trustedTenantId/);
  const key = balanced();
  key.idempotencyKey = "short";
  assert.throws(() => createBalancedLedgerEntry(key, tenantId), /idempotency key/);
  const count = balanced();
  count.postings = [count.postings[0]];
  assert.throws(() => createBalancedLedgerEntry(count, tenantId), /between 2 and 100/);
});

test("rejects unknown payload fields and accessor-backed values", () => {
  const extra = { ...balanced(), tenantId };
  assert.throws(() => createBalancedLedgerEntry(extra, tenantId), /unsupported fields/);
  const accessor = balanced();
  Object.defineProperty(accessor.postings[0], "amountMinor", { get: () => 12500, enumerable: true });
  assert.throws(() => createBalancedLedgerEntry(accessor, tenantId), /accessor properties/);
});

test("rejects oversized memos and totals that exceed safe integer range", () => {
  const memo = balanced();
  memo.postings[0].memo = "x".repeat(501);
  assert.throws(() => createBalancedLedgerEntry(memo, tenantId), /memo/);
  const overflow = {
    idempotencyKey: "invoice-2026-overflow",
    postings: [
      { accountId: "a", side: "debit", amountMinor: Number.MAX_SAFE_INTEGER, currency: "EUR" },
      { accountId: "b", side: "debit", amountMinor: 1, currency: "EUR" },
      { accountId: "c", side: "credit", amountMinor: Number.MAX_SAFE_INTEGER, currency: "EUR" },
      { accountId: "d", side: "credit", amountMinor: 1, currency: "EUR" }
    ]
  };
  assert.throws(() => createBalancedLedgerEntry(overflow, tenantId), /safe integer range/);
});
