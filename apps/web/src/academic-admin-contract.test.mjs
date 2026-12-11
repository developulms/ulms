import test from "node:test";
import assert from "node:assert/strict";
import { isCalendarList, isOrganizationList, hasDuplicateOrganizationIds } from "./academic-admin-contract.mjs";

const calendar = {
  _id: "cal-1", academicYearCode: "2027-28", name: "Academic year", timezone: "Europe/Amsterdam",
  startDate: "2027-09-01T00:00:00.000Z", endDate: "2028-08-31T23:59:59.999Z",
  status: "draft", updatedAt: "2026-12-01T00:00:00.000Z",
  terms: [{ code: "T1", name: "Term 1", startDate: "2027-09-01T00:00:00.000Z", endDate: "2028-01-31T23:59:59.999Z", status: "scheduled" }]
};
const org = {
  _id: "campus-1", code: "MAIN", name: "Main campus", type: "campus", status: "active",
  parentId: null, ancestorIds: [], depth: 0, updatedAt: "2026-12-01T00:00:00.000Z"
};

test("accepts valid calendar envelopes and rejects malformed or duplicate calendar records", () => {
  assert.equal(isCalendarList([calendar]), true);
  assert.equal(isCalendarList({ items: [calendar] }), false);
  assert.equal(isCalendarList([{ ...calendar, status: "unknown" }]), false);
  assert.equal(isCalendarList([{ ...calendar, terms: [{ ...calendar.terms[0], code: "" }] }]), false);
  assert.equal(isCalendarList([calendar, calendar]), false);
});
test("accepts valid organization records and rejects invalid hierarchy metadata", () => {
  assert.equal(isOrganizationList([org]), true);
  assert.equal(isOrganizationList([{ ...org, depth: -1 }]), false);
  assert.equal(isOrganizationList([{ ...org, parentId: 7 }]), false);
  assert.equal(isOrganizationList([org, org]), false);
});
test("detects repeated organization identifiers when combining hierarchy branches", () => {
  assert.equal(hasDuplicateOrganizationIds([org, { ...org, _id: "faculty-1" }]), false);
  assert.equal(hasDuplicateOrganizationIds([org, org]), true);
});
