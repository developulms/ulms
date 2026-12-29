import test from "node:test";
import assert from "node:assert/strict";
import { isStudentLedger, isStudentLedgerList } from "./student-ledger-contract.mjs";

const entry = (overrides = {}) => ({
  entryId: "entry-1", tenantId: "tenant-1", accountId: "student-1", currency: "EUR",
  direction: "debit", amountMinor: 12500, sourceType: "fee_charge", sourceId: "invoice-1",
  idempotencyKey: "idem-1", effectiveAt: "2026-12-01T00:00:00.000Z",
  recordedAt: "2026-12-01T10:00:00.000Z", actorId: "finance-admin", reason: "Tuition charge",
  ...overrides
});
const ledger = () => ({
  _id: "student-1", tenantId: "tenant-1", accountId: "student-1", currency: "EUR",
  entries: [entry()], balanceMinor: 12500, revision: 1,
  createdAt: "2026-12-01T10:00:00.000Z", updatedAt: "2026-12-01T10:00:00.000Z"
});

test("accepts a tenant-scoped ledger whose balance matches its immutable entries", () => {
  assert.equal(isStudentLedger(ledger()), true);
  assert.equal(isStudentLedgerList({ items: [ledger()], limit: 100 }), true);
});

test("rejects malformed ledger identity, currency, timestamps, revision and balance", () => {
  for (const [field, value] of [
    ["_id", "other-account"], ["tenantId", ""], ["accountId", "../escape"],
    ["currency", "EURO"], ["revision", 0], ["createdAt", "2026-12-01"],
    ["updatedAt", "bad"], ["balanceMinor", -1]
  ]) {
    const row = ledger(); row[field] = value;
    assert.equal(isStudentLedger(row), false, field);
  }
});

test("rejects cross-tenant/account entries, malformed amounts, duplicate IDs and invalid timestamps", () => {
  const cases = [
    { tenantId: "tenant-2" }, { accountId: "student-2" }, { amountMinor: 0 },
    { amountMinor: Number.MAX_SAFE_INTEGER + 1 }, { effectiveAt: "2026-12-02T00:00:00.000Z" },
    { recordedAt: "2026-12-01" }, { reason: " padded " }, { sourceType: "unknown" }
  ];
  for (const override of cases) {
    const row = ledger(); row.entries = [entry(override)];
    assert.equal(isStudentLedger(row), false);
  }
  const duplicate = ledger(); duplicate.entries.push(entry({ entryId: "entry-1", idempotencyKey: "idem-2" }));
  duplicate.balanceMinor = 25000;
  assert.equal(isStudentLedger(duplicate), false);
});

test("validates exact one-time compensating reversals and arithmetic", () => {
  const row = ledger();
  row.entries.push(entry({
    entryId: "entry-2", direction: "credit", sourceType: "reversal", sourceId: "reversal-1",
    idempotencyKey: "idem-2", amountMinor: 12500, reversesEntryId: "entry-1",
    effectiveAt: "2026-12-02T00:00:00.000Z", recordedAt: "2026-12-02T10:00:00.000Z"
  }));
  row.balanceMinor = 0; row.revision = 2;
  assert.equal(isStudentLedger(row), true);
  const mismatch = structuredClone(row); mismatch.entries[1].amountMinor = 12499;
  assert.equal(isStudentLedger(mismatch), false);
  const repeated = structuredClone(row);
  repeated.entries.push({ ...row.entries[1], entryId: "entry-3", sourceId: "reversal-2", idempotencyKey: "idem-3" });
  repeated.balanceMinor = -12500; repeated.revision = 3;
  assert.equal(isStudentLedger(repeated), false);
});

test("rejects duplicate accounts and invalid list bounds", () => {
  assert.equal(isStudentLedgerList({ items: [ledger(), ledger()], limit: 100 }), false);
  assert.equal(isStudentLedgerList({ items: [ledger()], limit: 0 }), false);
  assert.equal(isStudentLedgerList({ items: [ledger()], limit: 1 }), true);
});

test("rejects a reversal that appears before its original entry", () => {
  const original = entry();
  const reversal = entry({
    entryId: "entry-2", direction: "credit", sourceType: "reversal", sourceId: "reversal-1",
    idempotencyKey: "idem-2", reversesEntryId: "entry-1",
    effectiveAt: "2026-12-02T00:00:00.000Z", recordedAt: "2026-12-02T10:00:00.000Z"
  });
  const row = ledger(); row.entries = [reversal, original]; row.balanceMinor = 0; row.revision = 2;
  assert.equal(isStudentLedger(row), false);
});
