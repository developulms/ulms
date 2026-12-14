import test from "node:test";
import assert from "node:assert/strict";
import { isCalendarList, isOrganizationList, hasDuplicateOrganizationIds, isCalendarMutationResult, isOrganizationMutationResult } from "./academic-admin-contract.mjs";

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


test("calendar mutation responses validate exact identity, lifecycle, term transitions and payload", () => {
  const activated = { ...calendar, _id: "cal-1", status: "published", terms: [{ ...calendar.terms[0], status: "active" }], updatedAt: "2026-12-02T00:00:00.000Z" };
  assert.equal(isCalendarMutationResult(activated, { _id: "cal-1", status: "published", termCode: "T1", termStatus: "active", updatedAfter: calendar.updatedAt }), true);
  assert.equal(isCalendarMutationResult(activated, { _id: "other", status: "published" }), false);
  assert.equal(isCalendarMutationResult(activated, { _id: "cal-1", status: "draft" }), false);
  assert.equal(isCalendarMutationResult(activated, { _id: "cal-1", termCode: "T2", termStatus: "active" }), false);
  assert.equal(isCalendarMutationResult(activated, { _id: "cal-1", termCode: "T1", termStatus: "completed" }), false);
  assert.equal(isCalendarMutationResult({ ...activated, updatedAt: calendar.updatedAt }, { _id: "cal-1", updatedAfter: calendar.updatedAt }), false);
  assert.equal(isCalendarMutationResult({ ...activated, name: "Unexpected" }, { name: "Academic year" }), false);
  assert.equal(isCalendarMutationResult(null, { status: "draft" }), false);
});

test("calendar create and term update responses compare normalized dates and complete term sets", () => {
  const created = { ...calendar, startDate: "2027-09-01T00:00:00.000Z", endDate: "2028-08-31T23:59:59.999Z" };
  assert.equal(isCalendarMutationResult(created, { status: "draft", academicYearCode: "2027-28", name: "Academic year", startDate: "2027-09-01", endDate: "2028-08-31", terms: [{ code: "T1", name: "Term 1", status: "scheduled", startDate: "2027-09-01", endDate: "2028-01-31" }] }), true);
  assert.equal(isCalendarMutationResult(created, { terms: [{ code: "T1", name: "Wrong", status: "scheduled", startDate: "2027-09-01", endDate: "2028-01-31" }] }), false);
});

test("organization mutation responses validate identity, hierarchy and resulting state", () => {
  const moved = { ...org, parentId: "faculty-1", ancestorIds: ["campus-1", "faculty-1"], depth: 2 };
  assert.equal(isOrganizationMutationResult(moved, { _id: "campus-1", status: "active", parentId: "faculty-1", ancestorIds: ["campus-1", "faculty-1"] }), true);
  assert.equal(isOrganizationMutationResult(moved, { _id: "other", status: "active" }), false);
  assert.equal(isOrganizationMutationResult(moved, { _id: "campus-1", status: "archived" }), false);
  assert.equal(isOrganizationMutationResult(moved, { _id: "campus-1", parentId: "other" }), false);
  assert.equal(isOrganizationMutationResult(null, { status: "active" }), false);
});
