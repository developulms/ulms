import test from "node:test";
import assert from "node:assert/strict";
import { isPolicyList, isPolicyAuditPage, policyAuditCursor, policyAuditHasDuplicateIds } from "./calendar-policy-contract.mjs";

const policy = {
  _id: "p1", policyCode: "AY", version: 1, name: "Academic year", status: "draft",
  timezone: "Europe/Amsterdam", effectiveFrom: "2027-01-01T00:00:00.000Z", effectiveTo: null,
  academicYearBoundary: { month: 9, day: 1 },
  termRules: { minimumTerms: 2, maximumTerms: 4, minimumDurationDays: 30, maximumDurationDays: 180, minimumGapDays: 0, maximumGapDays: 30 },
  registrationWindowDays: 30, examinationWindowDays: 30, holidays: [],
  createdAt: "2026-01-01T00:00:00.000Z"
};
const audit = { _id: "a1", policyId: "p1", policyCode: "AY", version: 1, action: "draft-created", actorId: "actor", occurredAt: "2026-01-01T00:00:00.000Z" };

test("validates policy list envelopes and rejects malformed policy data", () => {
  assert.equal(isPolicyList([policy]), true);
  assert.equal(isPolicyList({ items: [policy] }), false);
  assert.equal(isPolicyList([{ ...policy, status: "unknown" }]), false);
  assert.equal(isPolicyList([{ ...policy, termRules: null }]), false);
});
test("validates audit records and derives stable compound cursors", () => {
  assert.equal(isPolicyAuditPage([audit]), true);
  assert.deepEqual(policyAuditCursor([audit]), { before: audit.occurredAt, beforeId: audit._id });
  assert.equal(policyAuditCursor([]), null);
  assert.equal(isPolicyAuditPage([{ ...audit, action: "delete-all" }]), false);
});
test("detects repeated audit identifiers across pages", () => {
  assert.equal(policyAuditHasDuplicateIds(new Set(["a1"]), [{ ...audit, _id: "a2" }]), false);
  assert.equal(policyAuditHasDuplicateIds(new Set(["a1"]), [audit]), true);
});
