const test = require("node:test");
const assert = require("node:assert/strict");
const { createBalancedLedgerEntry } = require("../dist/finance/ledger-policy");

const balanced = () => ({
  idempotencyKey: "invoice-2026-000001",
  postings: [
    { accountId: "student-receivable", side: "debit", amountMinor: 12500, currency: "EUR", memo: " Tuition " },
    { accountId: "tuition-income", side: "credit", amountMinor: 12500, currency: "EUR" }
  ]
});

test("creates a balanced single-currency entry using integer minor units", () => {
  const result = createBalancedLedgerEntry(balanced());
  assert.equal(result.currency, "EUR");
  assert.equal(result.debitTotalMinor, 12500);
  assert.equal(result.creditTotalMinor, 12500);
  assert.equal(result.postings[0].memo, "Tuition");
});

test("rejects unbalanced entries", () => {
  const input = balanced();
  input.postings[1].amountMinor = 12499;
  assert.throws(() => createBalancedLedgerEntry(input), /not balanced/);
});

test("rejects floating-point, zero, negative and unsafe amounts", () => {
  for (const amountMinor of [12.5, 0, -1, Number.MAX_SAFE_INTEGER + 1]) {
    const input = balanced();
    input.postings[0].amountMinor = amountMinor;
    input.postings[1].amountMinor = amountMinor;
    assert.throws(() => createBalancedLedgerEntry(input), /positive safe integers/);
  }
});

test("rejects mixed currencies and malformed currency codes", () => {
  const mixed = balanced();
  mixed.postings[1].currency = "USD";
  assert.throws(() => createBalancedLedgerEntry(mixed), /mix currencies/);
  const malformed = balanced();
  malformed.postings[0].currency = "EU";
  assert.throws(() => createBalancedLedgerEntry(malformed), /currency code/);
});

test("allows multiple lines for the same account while preserving double-entry balance", () => {
  const input = {
    idempotencyKey: "invoice-2026-split",
    postings: [
      { accountId: "student-receivable", side: "debit", amountMinor: 7000, currency: "EUR" },
      { accountId: "student-receivable", side: "debit", amountMinor: 5500, currency: "EUR" },
      { accountId: "tuition-income", side: "credit", amountMinor: 12500, currency: "EUR" }
    ]
  };
  const result = createBalancedLedgerEntry(input);
  assert.equal(result.debitTotalMinor, 12500);
  assert.equal(result.postings.length, 3);
});

test("rejects invalid idempotency keys and posting counts", () => {
  const key = balanced();
  key.idempotencyKey = "short";
  assert.throws(() => createBalancedLedgerEntry(key), /idempotency key/);
  const count = balanced();
  count.postings = [count.postings[0]];
  assert.throws(() => createBalancedLedgerEntry(count), /between 2 and 100/);
});

test("rejects oversized memos and totals that exceed safe integer range", () => {
  const memo = balanced();
  memo.postings[0].memo = "x".repeat(501);
  assert.throws(() => createBalancedLedgerEntry(memo), /memo/);
  const overflow = {
    idempotencyKey: "invoice-2026-overflow",
    postings: [
      { accountId: "a", side: "debit", amountMinor: Number.MAX_SAFE_INTEGER, currency: "EUR" },
      { accountId: "b", side: "debit", amountMinor: 1, currency: "EUR" },
      { accountId: "c", side: "credit", amountMinor: Number.MAX_SAFE_INTEGER, currency: "EUR" },
      { accountId: "d", side: "credit", amountMinor: 1, currency: "EUR" }
    ]
  };
  assert.throws(() => createBalancedLedgerEntry(overflow), /safe integer range/);
});
