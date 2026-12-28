const test = require("node:test");
const assert = require("node:assert/strict");
const { createReconciliationPreview } = require("../dist/finance/reconciliation-policy");

const baseLine = (overrides = {}) => ({
  lineId: "settlement-line-001",
  providerId: "provider-eu-01",
  providerAccountReference: "merchant-account-01",
  providerReference: "invoice-2026-001",
  amountMinor: 12500,
  currency: "EUR",
  direction: "inflow",
  ...overrides
});
const baseSource = (overrides = {}) => ({
  recordId: "ledger-record-001",
  providerId: "provider-eu-01",
  providerAccountReference: "merchant-account-01",
  providerReference: "invoice-2026-001",
  expectedAmountMinor: 12500,
  currency: "EUR",
  direction: "inflow",
  ...overrides
});
const preview = (settlementLines = [baseLine()], sourceRecords = [baseSource()]) =>
  createReconciliationPreview({ settlementLines, sourceRecords });

test("matches provider/account/reference scoped settlement lines and returns immutable preview", () => {
  const result = preview();
  assert.equal(result.status, "preview");
  assert.equal(result.lineCount, 1);
  assert.equal(result.matchedCount, 1);
  assert.equal(result.exceptionCount, 0);
  assert.equal(result.lines[0].status, "matched");
  assert.equal(result.lines[0].sourceRecordId, "ledger-record-001");
  assert.deepEqual(result.totalsByCurrency, [{
    currency: "EUR", lineCount: 1, settlementAmountMinor: 12500,
    matchedAmountMinor: 12500, exceptionAmountMinor: 0
  }]);
  assert.equal(Object.isFrozen(result), true);
  assert.equal(Object.isFrozen(result.lines), true);
  assert.equal(Object.isFrozen(result.lines[0]), true);
  assert.equal(Object.isFrozen(result.totalsByCurrency[0]), true);
});

test("aggregates split settlements against one source record without rounding", () => {
  const result = preview([
    baseLine({ lineId: "settlement-002", amountMinor: 4000 }),
    baseLine({ lineId: "settlement-001", amountMinor: 8500 })
  ]);
  assert.equal(result.matchedCount, 2);
  assert.deepEqual(result.lines.map(line => line.lineId), ["settlement-001", "settlement-002"]);
  assert.equal(result.totalsByCurrency[0].settlementAmountMinor, 12500);
});

test("classifies missing, ambiguous, partial and excess source matches", () => {
  assert.equal(preview([baseLine()], []).lines[0].status, "unmatched");
  const duplicate = baseSource({ recordId: "ledger-record-002" });
  assert.equal(preview([baseLine()], [baseSource(), duplicate]).lines[0].status, "ambiguous_source");
  assert.equal(preview([baseLine({ amountMinor: 6000 })]).lines[0].status, "partial_settlement");
  assert.equal(preview([baseLine({ amountMinor: 13000 })]).lines[0].status, "amount_mismatch");
});

test("reports currency and direction mismatches separately", () => {
  const result = preview([
    baseLine({ lineId: "currency-line", currency: "USD" }),
    baseLine({ lineId: "direction-line", direction: "outflow" })
  ]);
  assert.deepEqual(result.lines.map(line => line.status), ["currency_mismatch", "direction_mismatch"]);
  assert.equal(result.matchedCount, 0);
  assert.equal(result.exceptionCount, 2);
  assert.equal(result.totalsByCurrency.length, 2);
});

test("does not match across provider or provider-account boundaries", () => {
  const result = preview([
    baseLine({ providerId: "provider-other" }),
    baseLine({ lineId: "account-line", providerAccountReference: "merchant-account-other" })
  ]);
  assert.deepEqual(result.lines.map(line => line.status), ["unmatched", "unmatched"]);
});

test("rejects duplicate settlement and source identifiers", () => {
  assert.throws(() => preview([baseLine(), baseLine()], [baseSource()]), /identifiers must be unique/);
  assert.throws(() => preview([baseLine()], [baseSource(), baseSource()]), /identifiers must be unique/);
});

test("rejects malformed, sparse, oversized and accessor-backed inputs", () => {
  assert.throws(() => createReconciliationPreview(null), /plain object/);
  assert.throws(() => createReconciliationPreview({ settlementLines: {}, sourceRecords: [] }), /dense native array/);
  const sparse = new Array(1);
  assert.throws(() => preview(sparse, [baseSource()]), /dense native array/);
  const accessor = baseLine();
  Object.defineProperty(accessor, "amountMinor", { enumerable: true, get() { throw new Error("getter executed"); } });
  assert.throws(() => preview([accessor]), /accessor-backed/);
  assert.throws(() => preview(new Array(10001).fill(baseLine()), []), /10,000/);
});

test("rejects unknown fields, symbols, invalid amounts, currency and directions", () => {
  assert.throws(() => preview([baseLine({ unexpected: true })]), /unsupported or accessor-backed/);
  const symbolRecord = baseLine();
  symbolRecord[Symbol("hidden")] = true;
  assert.throws(() => preview([symbolRecord]), /symbol properties/);
  for (const amountMinor of [0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1]) {
    assert.throws(() => preview([baseLine({ amountMinor })]), /positive safe integer/);
  }
  assert.throws(() => preview([baseLine({ currency: "EU" })]), /ISO 4217/);
  assert.throws(() => preview([baseLine({ direction: "sideways" })]), /direction is invalid/);
});

test("rejects unsafe currency totals rather than silently overflowing", () => {
  const sourceRecords = [baseSource({ expectedAmountMinor: Number.MAX_SAFE_INTEGER })];
  const settlementLines = [
    baseLine({ lineId: "overflow-1", amountMinor: Number.MAX_SAFE_INTEGER }),
    baseLine({ lineId: "overflow-2", amountMinor: 1 })
  ];
  assert.throws(() => preview(settlementLines, sourceRecords), /safe integer range/);
});

test("rejects proxy-backed preview records and arrays before reflection traps execute", () => {
  let invoked = false;
  const hostileRecord = new Proxy({}, {
    getPrototypeOf() { invoked = true; throw new Error("record prototype trap"); },
    ownKeys() { invoked = true; throw new Error("record keys trap"); }
  });
  const hostileArray = new Proxy([], {
    getPrototypeOf() { invoked = true; throw new Error("array prototype trap"); },
    ownKeys() { invoked = true; throw new Error("array keys trap"); },
    get() { invoked = true; throw new Error("array get trap"); }
  });
  assert.throws(() => createReconciliationPreview(hostileRecord), /plain object/);
  assert.throws(() => createReconciliationPreview({ settlementLines: hostileArray, sourceRecords: [] }), /dense native array/);
  assert.equal(invoked, false);
});

test("rejects three-letter currency-shaped values that are not supported ISO 4217 codes", () => {
  assert.throws(() => createReconciliationPreview({
    settlementLines: [baseLine({ currency: "ZZZ" })], sourceRecords: []
  }), /supported ISO 4217/);
  assert.throws(() => createReconciliationPreview({
    settlementLines: [], sourceRecords: [baseSource({ currency: "ZZZ" })]
  }), /supported ISO 4217/);
});

test("rejects revoked record and array proxies before native reflection", () => {
  const record = Proxy.revocable({}, {});
  const array = Proxy.revocable([], {});
  record.revoke();
  array.revoke();
  assert.throws(() => createReconciliationPreview(record.proxy), /plain object/);
  assert.throws(() => createReconciliationPreview({ settlementLines: array.proxy, sourceRecords: [] }), /dense native array/);
});
