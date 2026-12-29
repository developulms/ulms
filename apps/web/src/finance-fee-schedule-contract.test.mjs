import test from "node:test";
import assert from "node:assert/strict";
import { isFinanceFeeSchedule, isFinanceFeeScheduleList } from "./finance-fee-schedule-contract.mjs";

const valid = () => ({
  scheduleId: "fee-2027", tenantId: "tenant-1", programId: "BSC-CS", cohortId: null,
  termId: "2027:TERM1", currency: "EUR", effectiveFrom: "2027-01-01", effectiveTo: "2027-06-30",
  createdBy: "finance-admin", version: 1, status: "draft",
  lines: [
    { code: "TUITION", description: "Tuition", amountMinor: 125000, dueOffsetDays: 0, refundable: false },
    { code: "LAB", description: "Laboratory", amountMinor: 5000, dueOffsetDays: 30, refundable: true }
  ],
  totalMinor: 130000, createdAt: "2026-12-01T10:00:00.000Z", updatedAt: "2026-12-01T10:00:00.000Z"
});

test("accepts a structurally valid tenant-scoped draft fee schedule", () => {
  assert.equal(isFinanceFeeSchedule(valid()), true);
});

test("rejects malformed identifiers, tenant scope, currency and dates", () => {
  for (const [field, value] of [
    ["scheduleId", ""], ["tenantId", ""], ["programId", "../escape"], ["termId", ""],
    ["currency", "EURO"], ["effectiveFrom", "2027-02-30"], ["effectiveTo", "2026-12-31"]
  ]) {
    const row = valid(); row[field] = value;
    assert.equal(isFinanceFeeSchedule(row), false, field);
  }
});

test("rejects unsafe, negative or inconsistent fee line amounts and totals", () => {
  const cases = [
    line => { line.amountMinor = -1; },
    line => { line.amountMinor = Number.MAX_SAFE_INTEGER + 1; },
    line => { line.dueOffsetDays = -1; },
    line => { line.dueOffsetDays = 3651; },
    line => { line.description = "  "; },
    line => { line.refundable = "false"; }
  ];
  for (const mutate of cases) {
    const row = valid(); mutate(row.lines[0]);
    assert.equal(isFinanceFeeSchedule(row), false);
  }
  const mismatch = valid(); mismatch.totalMinor++;
  assert.equal(isFinanceFeeSchedule(mismatch), false);
  const duplicate = valid(); duplicate.lines[1].code = duplicate.lines[0].code;
  assert.equal(isFinanceFeeSchedule(duplicate), false);
});

test("requires publication and retirement provenance for transitioned schedules", () => {
  const published = valid(); published.status = "published";
  assert.equal(isFinanceFeeSchedule(published), false);
  published.publishedBy = "approver"; published.publishedAt = "2026-12-02T10:00:00.000Z";
  assert.equal(isFinanceFeeSchedule(published), true);
  const retired = { ...published, status: "retired" };
  delete retired.retiredBy; delete retired.retiredAt;
  assert.equal(isFinanceFeeSchedule(retired), false);
  retired.retiredBy = "finance-admin"; retired.retiredAt = "2026-12-03T10:00:00.000Z";
  assert.equal(isFinanceFeeSchedule(retired), true);
});

test("requires canonical timestamps and valid lifecycle provenance", () => {
  const malformedTime = valid(); malformedTime.createdAt = "2026-12-01";
  assert.equal(isFinanceFeeSchedule(malformedTime), false);
  const spoofedDraft = valid(); spoofedDraft.publishedBy = "approver";
  assert.equal(isFinanceFeeSchedule(spoofedDraft), false);
  const sameActor = valid(); sameActor.status = "published";
  sameActor.publishedBy = sameActor.createdBy; sameActor.publishedAt = "2026-12-02T10:00:00.000Z";
  assert.equal(isFinanceFeeSchedule(sameActor), false);
  const paddedDescription = valid(); paddedDescription.lines[0].description = " Tuition ";
  assert.equal(isFinanceFeeSchedule(paddedDescription), false);
});

test("validates bounded fee schedule lists with unique IDs and one tenant", () => {
  const first = valid();
  const second = { ...valid(), scheduleId: "fee-2028" };
  assert.equal(isFinanceFeeScheduleList({ items: [first, second], limit: 100 }), true);
  assert.equal(isFinanceFeeScheduleList({ items: [first, second], limit: 1 }), false);
  assert.equal(isFinanceFeeScheduleList({ items: [first, first], limit: 100 }), false);
  assert.equal(isFinanceFeeScheduleList({ items: [first, { ...second, tenantId: "tenant-2" }], limit: 100 }), false);
  assert.equal(isFinanceFeeScheduleList({ items: [first], limit: 0 }), false);
});
