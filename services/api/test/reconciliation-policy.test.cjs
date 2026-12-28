const test = require("node:test");
const assert = require("node:assert/strict");
const { createReconciliationPreview } = require("../dist/finance/reconciliation-policy");

const source = (overrides = {}) => ({
  recordId: "payment-1", providerId: "provider-a", providerAccountReference: "acct-a",
  providerReference: "txn-1", expectedAmountMinor: 12500, currency: "EUR", direction: "inflow", ...overrides
});
const line = (overrides = {}) => ({
  lineId: "line-1", providerId: "provider-a", providerAccountReference: "acct-a",
  providerReference: "txn-1", amountMinor: 12500, currency: "EUR", direction: "inflow", ...overrides
});

test("matches exact provider reference, account, direction, currency and minor-unit amount", () => {
  const preview = createReconciliationPreview({ settlementLines: [line()], sourceRecords: [source()] });
  assert.equal(preview.status, "preview");
  assert.equal(preview.matchedCount, 1);
  assert.equal(preview.lines[0].status, "matched");
  assert.equal(preview.lines[0].sourceRecordId, "payment-1");
  assert.equal(preview.totalsByCurrency[0].matchedAmountMinor, 12500);
});

test("aggregates legitimate split settlement lines before comparing the source amount", () => {
  const preview = createReconciliationPreview({
    settlementLines: [
      line({ lineId: "split-a", amountMinor: 5000 }),
      line({ lineId: "split-b", amountMinor: 7500 })
    ],
    sourceRecords: [source()]
  });
  assert.deepEqual(preview.lines.map(item => item.status), ["matched", "matched"]);
  assert.equal(preview.matchedCount, 2);
  assert.equal(preview.totalsByCurrency[0].matchedAmountMinor, 12500);
});

test("classifies unmatched, ambiguous, partial, amount, currency and direction exceptions", () => {
  const lines = [
    line({ lineId: "unmatched", providerReference: "missing" }),
    line({ lineId: "ambiguous", providerReference: "ambiguous" }),
    line({ lineId: "partial", providerReference: "partial", amountMinor: 5000 }),
    line({ lineId: "over", providerReference: "over", amountMinor: 13000 }),
    line({ lineId: "currency", providerReference: "currency", currency: "USD" }),
    line({ lineId: "direction", providerReference: "direction", direction: "outflow" })
  ];
  const sources = [
    source({ recordId: "ambiguous-a", providerReference: "ambiguous" }),
    source({ recordId: "ambiguous-b", providerReference: "ambiguous" }),
    source({ recordId: "partial-source", providerReference: "partial" }),
    source({ recordId: "over-source", providerReference: "over" }),
    source({ recordId: "currency-source", providerReference: "currency" }),
    source({ recordId: "direction-source", providerReference: "direction" })
  ];
  const preview = createReconciliationPreview({ settlementLines: lines, sourceRecords: sources });
  assert.deepEqual(preview.lines.map(item => item.status), [
    "ambiguous_source", "currency_mismatch", "direction_mismatch",
    "amount_mismatch", "partial_settlement", "unmatched"
  ]);
  assert.equal(preview.exceptionCount, 6);
});

test("keeps currency totals separate and sorts currency buckets deterministically", () => {
  const preview = createReconciliationPreview({
    settlementLines: [line({ lineId: "z", currency: "USD", providerReference: "usd" }), line({ lineId: "a" })],
    sourceRecords: [source({ recordId: "usd-source", providerReference: "usd", currency: "USD" }), source()]
  });
  assert.deepEqual(preview.totalsByCurrency.map(item => item.currency), ["EUR", "USD"]);
  assert.equal(preview.totalsByCurrency[0].settlementAmountMinor, 12500);
  assert.equal(preview.totalsByCurrency[1].settlementAmountMinor, 12500);
});

test("rejects client-controlled ownership fields, malformed records and duplicate IDs", () => {
  assert.throws(() => createReconciliationPreview({ tenantId: "tenant-a", settlementLines: [], sourceRecords: [] }), /unsupported/);
  assert.throws(() => createReconciliationPreview({ settlementLines: [line({ tenantId: "tenant-a" })], sourceRecords: [] }), /unsupported/);
  assert.throws(() => createReconciliationPreview({ settlementLines: [line(), line()], sourceRecords: [] }), /identifiers must be unique/);
  assert.throws(() => createReconciliationPreview({ settlementLines: [line({ amountMinor: 1.5 })], sourceRecords: [] }), /safe integer/);
  const accessorLine = {};
  Object.defineProperty(accessorLine, "lineId", { enumerable: true, get() { throw new Error("getter must not execute"); } });
  assert.throws(() => createReconciliationPreview({ settlementLines: [accessorLine], sourceRecords: [] }), /accessor-backed/);
  const sparseLines = new Array(1);
  assert.throws(() => createReconciliationPreview({ settlementLines: sparseLines, sourceRecords: [] }), /dense native array/);
});

test("rejects totals outside JavaScript safe integer range", () => {
  assert.throws(() => createReconciliationPreview({
    settlementLines: [line({ amountMinor: Number.MAX_SAFE_INTEGER }), line({ lineId: "line-2", providerReference: "txn-2", amountMinor: 1 })],
    sourceRecords: []
  }), /safe integer range/);
});

test("returns immutable preview and never represents it as approved", () => {
  const preview = createReconciliationPreview({ settlementLines: [line()], sourceRecords: [source()] });
  assert.equal(preview.status, "preview");
  assert.equal(Object.isFrozen(preview), true);
  assert.equal(Object.isFrozen(preview.lines), true);
  assert.equal(Object.isFrozen(preview.lines[0]), true);
  assert.equal(Reflect.set(preview.lines[0], "status", "approved"), false);
});

test("uses locale-independent code-point ordering for line IDs and currency totals", () => {
  const preview = createReconciliationPreview({
    settlementLines: [
      line({ lineId: "a-2", currency: "USD" }),
      line({ lineId: "a-10", currency: "EUR" }),
      line({ lineId: "A-1", currency: "GBP" })
    ],
    sourceRecords: [source()]
  });
  assert.deepEqual(preview.lines.map(item => item.lineId), ["A-1", "a-10", "a-2"]);
  assert.deepEqual(preview.totalsByCurrency.map(item => item.currency), ["EUR", "GBP", "USD"]);
});


test("rejects three-letter currency-shaped values that are not supported ISO 4217 codes", () => {
  assert.throws(() => createReconciliationPreview({
    settlementLines: [line({ currency: "ZZZ" })], sourceRecords: []
  }), /supported ISO 4217/);
  assert.throws(() => createReconciliationPreview({
    settlementLines: [], sourceRecords: [source({ currency: "ZZZ" })]
  }), /supported ISO 4217/);
});
