import test from "node:test";
import assert from "node:assert/strict";
import { buildCalendarDraftPayload, buildCalendarMetadataPayload, buildCalendarTermsPayload } from "./calendar-input.mjs";

const valid = {
  academicYearCode: "2027-28", name: "Academic year", timezone: "Europe/Amsterdam",
  startDate: "2027-09-01", endDate: "2028-08-31",
  terms: [{ code: "TERM1", name: "Term 1", startDate: "2027-09-01", endDate: "2028-01-31",
    registrationStartDate: "2027-08-01", registrationEndDate: "2027-09-15",
    examinationStartDate: "2028-01-10", examinationEndDate: "2028-01-31" }]
};

test("normalizes valid calendar metadata and term payloads", () => {
  assert.deepEqual(buildCalendarDraftPayload(valid), { ...valid, academicYearCode: "2027-28" });
  assert.deepEqual(buildCalendarMetadataPayload(valid, valid.terms), {
    academicYearCode: "2027-28", name: "Academic year", timezone: "Europe/Amsterdam",
    startDate: "2027-09-01", endDate: "2028-08-31"
  });
  assert.deepEqual(buildCalendarTermsPayload(valid.terms, valid), valid.terms);
});

test("rejects malformed, impossible and reversed calendar dates", () => {
  for (const patch of [
    { startDate: "2027-02-29" }, { endDate: "2028-02-30" },
    { startDate: "2027-9-01" }, { endDate: "2027-08-31" }
  ]) assert.throws(() => buildCalendarDraftPayload({ ...valid, ...patch }), { message: "CALENDAR_DATE_RANGE_INVALID" });
});

test("rejects invalid codes, names and timezones", () => {
  assert.throws(() => buildCalendarDraftPayload({ ...valid, academicYearCode: "x" }), { message: "CALENDAR_CODE_INVALID" });
  assert.throws(() => buildCalendarDraftPayload({ ...valid, name: " " }), { message: "CALENDAR_NAME_INVALID" });
  assert.throws(() => buildCalendarDraftPayload({ ...valid, timezone: "Mars/Olympus" }), { message: "CALENDAR_TIMEZONE_INVALID" });
});

test("rejects duplicate, invalid, out-of-range and overlapping terms", () => {
  const first = valid.terms[0];
  const duplicate = { ...first, code: "term1" };
  assert.throws(() => buildCalendarDraftPayload({ ...valid, terms: [first, duplicate] }), { message: "CALENDAR_TERM_CODE_INVALID" });
  assert.throws(() => buildCalendarDraftPayload({ ...valid, terms: [{ ...first, startDate: "2027-02-30" }] }), { message: "CALENDAR_TERM_DATE_INVALID" });
  assert.throws(() => buildCalendarDraftPayload({ ...valid, terms: [{ ...first, startDate: "2027-08-31" }] }), { message: "CALENDAR_TERM_DATE_INVALID" });
  assert.throws(() => buildCalendarDraftPayload({ ...valid, terms: [first, { ...first, code: "TERM2", startDate: "2028-01-31" }] }), { message: "CALENDAR_TERM_OVERLAP" });
});

test("requires complete, valid registration and examination windows inside their term", () => {
  assert.throws(() => buildCalendarDraftPayload({ ...valid, terms: [{ ...valid.terms[0], registrationEndDate: "" }] }), { message: "CALENDAR_REGISTRATION_WINDOW_INVALID" });
  assert.throws(() => buildCalendarDraftPayload({ ...valid, terms: [{ ...valid.terms[0], examinationStartDate: "2028-02-01" }] }), { message: "CALENDAR_EXAMINATION_WINDOW_INVALID" });
});

test("term editor validates against the authoritative calendar boundaries", () => {
  assert.throws(() => buildCalendarTermsPayload([{ ...valid.terms[0], endDate: "2028-09-01" }], valid), { message: "CALENDAR_TERM_DATE_INVALID" });
});
