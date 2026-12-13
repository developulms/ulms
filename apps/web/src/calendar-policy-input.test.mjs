import test from "node:test";
import assert from "node:assert/strict";
import { buildCalendarPolicyPayload } from "./calendar-policy-input.mjs";

const valid = {
  policyCode: "AY-2027", name: "Academic year policy", timezone: "Europe/Amsterdam",
  effectiveFrom: "2027-01-01", effectiveTo: "2029-01-01",
  month: "9", day: "1", minimumTerms: "2", maximumTerms: "4",
  minimumDurationDays: "30", maximumDurationDays: "180", minimumGapDays: "0", maximumGapDays: "30",
  registrationWindowDays: "30", examinationWindowDays: "30",
  holidays: [{ code: "NYD", name: "New Year", startDate: "2028-01-01", endDate: "2028-01-01" }]
};

test("normalizes valid policy input and serializes only validated calendar dates", () => {
  assert.deepEqual(buildCalendarPolicyPayload(valid), {
    policyCode: "AY-2027", name: "Academic year policy", timezone: "Europe/Amsterdam",
    effectiveFrom: "2027-01-01T00:00:00.000Z", effectiveTo: "2029-01-01T00:00:00.000Z",
    academicYearBoundary: { month: 9, day: 1 },
    termRules: { minimumTerms: 2, maximumTerms: 4, minimumDurationDays: 30, maximumDurationDays: 180, minimumGapDays: 0, maximumGapDays: 30 },
    registrationWindowDays: 30, examinationWindowDays: 30,
    holidays: [{ code: "NYD", name: "New Year", startDate: "2028-01-01T00:00:00.000Z", endDate: "2028-01-01T00:00:00.000Z" }]
  });
});

test("rejects malformed or impossible policy effective dates before ISO serialization", () => {
  for (const patch of [{ effectiveFrom: "" }, { effectiveFrom: "2027-02-29" }, { effectiveTo: "2028-02-30" }, { effectiveTo: "2027-01-01" }]) {
    assert.throws(() => buildCalendarPolicyPayload({ ...valid, ...patch }), { message: "POLICY_EFFECTIVE_RANGE_INVALID" });
  }
});

test("rejects invalid timezone, policy code and name", () => {
  assert.throws(() => buildCalendarPolicyPayload({ ...valid, timezone: "Mars/Olympus" }), { message: "POLICY_TIMEZONE_INVALID" });
  assert.throws(() => buildCalendarPolicyPayload({ ...valid, policyCode: "x" }), { message: "POLICY_CODE_INVALID" });
  assert.throws(() => buildCalendarPolicyPayload({ ...valid, name: " " }), { message: "POLICY_NAME_INVALID" });
});

test("validates real academic-year boundary dates and ordered term rules", () => {
  assert.throws(() => buildCalendarPolicyPayload({ ...valid, month: "2", day: "30" }), { message: "POLICY_BOUNDARY_INVALID" });
  assert.throws(() => buildCalendarPolicyPayload({ ...valid, minimumTerms: "5", maximumTerms: "4" }), { message: "POLICY_TERM_RULES_INVALID" });
  assert.throws(() => buildCalendarPolicyPayload({ ...valid, minimumDurationDays: "90", maximumDurationDays: "30" }), { message: "POLICY_TERM_RULES_INVALID" });
  assert.throws(() => buildCalendarPolicyPayload({ ...valid, minimumGapDays: "20", maximumGapDays: "10" }), { message: "POLICY_TERM_RULES_INVALID" });
});

test("validates bounded numeric windows and unique, real holiday date ranges", () => {
  assert.throws(() => buildCalendarPolicyPayload({ ...valid, registrationWindowDays: "-1" }), { message: "POLICY_WINDOWS_INVALID" });
  assert.throws(() => buildCalendarPolicyPayload({ ...valid, holidays: [valid.holidays[0], { ...valid.holidays[0], code: "nyd" }] }), { message: "POLICY_HOLIDAY_CODE_INVALID" });
  assert.throws(() => buildCalendarPolicyPayload({ ...valid, holidays: [{ ...valid.holidays[0], startDate: "2028-02-30" }] }), { message: "POLICY_HOLIDAY_DATE_INVALID" });
  assert.throws(() => buildCalendarPolicyPayload({ ...valid, holidays: [{ ...valid.holidays[0], endDate: "2027-12-31" }] }), { message: "POLICY_HOLIDAY_DATE_INVALID" });
});
