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


const { createLedgerReversal } = require("../dist/finance/ledger-policy");

test("creates an immutable linked compensating entry with every posting side reversed", () => {
  const original = createBalancedLedgerEntry(balanced(), tenantId);
  const reversal = createLedgerReversal(
    original,
    tenantId,
    { originalEntryId: "journal-2026-000001", idempotencyKey: "reversal-2026-000001", reason: "Approved correction" }
  );
  assert.equal(reversal.originalEntryId, "journal-2026-000001");
  assert.equal(reversal.reason, "Approved correction");
  assert.deepEqual(reversal.entry.postings.map(({ accountId, side, amountMinor, currency }) => ({ accountId, side, amountMinor, currency })), [
    { accountId: "student-receivable", side: "credit", amountMinor: 12500, currency: "EUR" },
    { accountId: "tuition-income", side: "debit", amountMinor: 12500, currency: "EUR" }
  ]);
  assert.equal(reversal.entry.debitTotalMinor, original.creditTotalMinor);
  assert.equal(reversal.entry.creditTotalMinor, original.debitTotalMinor);
  assert.equal(Object.isFrozen(reversal), true);
  assert.equal(Object.isFrozen(reversal.entry), true);
});

test("rejects cross-tenant, malformed, duplicate-key and unreasoned reversals", () => {
  const original = createBalancedLedgerEntry(balanced(), tenantId);
  assert.throws(() => createLedgerReversal({ ...original, tenantId: "tenant-other" }, tenantId, {
    originalEntryId: "journal-2026-000001", idempotencyKey: "reversal-2026-000001", reason: "Approved correction"
  }), /different tenant/);
  assert.throws(() => createLedgerReversal(original, tenantId, {
    originalEntryId: "journal-2026-000001", idempotencyKey: original.idempotencyKey, reason: "Approved correction"
  }), /distinct valid reversal/);
  assert.throws(() => createLedgerReversal(original, tenantId, {
    originalEntryId: "journal-2026-000001", idempotencyKey: "reversal-2026-000001", reason: "short"
  }), /reason/);
  assert.throws(() => createLedgerReversal(original, tenantId, {
    originalEntryId: "journal-2026-000001", idempotencyKey: "reversal-2026-000001", reason: "Approved correction", amount: 1
  }), /unsupported fields/);
});


test("rejects sparse, proxied and decorated posting arrays", () => {
  const sparse = balanced();
  sparse.postings = [sparse.postings[0], , sparse.postings[1]];
  assert.throws(() => createBalancedLedgerEntry(sparse, tenantId), /dense native array/);

  const proxied = balanced();
  proxied.postings = new Proxy(proxied.postings, {});
  assert.throws(() => createBalancedLedgerEntry(proxied, tenantId), /dense native array/);

  const decorated = balanced();
  decorated.postings.extra = "not-a-posting";
  assert.throws(() => createBalancedLedgerEntry(decorated, tenantId), /dense native array/);

  const accessor = balanced();
  Object.defineProperty(accessor.postings, "1", {
    configurable: true,
    enumerable: true,
    get: () => ({ accountId: "tuition-income", side: "credit", amountMinor: 12500, currency: "EUR" })
  });
  assert.throws(() => createBalancedLedgerEntry(accessor, tenantId), /indexed data values/);
});

test("rejects proxied ledger payload records before reading their properties", () => {
  const payload = new Proxy(balanced(), {});
  assert.throws(() => createBalancedLedgerEntry(payload, tenantId), /plain object/);
});
