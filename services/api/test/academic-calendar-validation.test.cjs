const test = require("node:test");
const assert = require("node:assert/strict");
const { validateAcademicCalendarInput, validateUpdateAcademicCalendarTermsInput } = require("../dist/academic/calendar.validation");
const { BadRequestException } = require("@nestjs/common");

function validInput() {
  return {
    academicYearCode: "2026_2027",
    name: "Academic Year 2026/27",
    timezone: "Africa/Kampala",
    startDate: "2026-08-01T00:00:00.000Z",
    endDate: "2027-07-31T23:59:59.999Z",
    terms: [
      { code: "T2", name: "Semester Two", startDate: "2027-01-01T00:00:00.000Z", endDate: "2027-05-31T23:59:59.999Z" },
      { code: "T1", name: "Semester One", startDate: "2026-08-01T00:00:00.000Z", endDate: "2026-12-20T23:59:59.999Z" }
    ]
  };
}

test("academic calendar validation normalizes and chronologically orders terms", () => {
  const result = validateAcademicCalendarInput(validInput());
  assert.equal(result.academicYearCode, "2026_2027");
  assert.equal(result.name, "Academic Year 2026/27");
  assert.deepEqual(result.terms.map((term) => term.code), ["T1", "T2"]);
  assert.ok(result.startDate instanceof Date);
  assert.equal(result.terms[0].status, "scheduled");
});

test("academic calendar validation rejects invalid timezone and date range", () => {
  const invalidTimezone = validInput();
  invalidTimezone.timezone = "Not/A_Real_Zone";
  assert.throws(() => validateAcademicCalendarInput(invalidTimezone), BadRequestException);

  const invalidDates = validInput();
  invalidDates.endDate = invalidDates.startDate;
  assert.throws(() => validateAcademicCalendarInput(invalidDates), BadRequestException);
});

test("academic calendar validation rejects duplicate and overlapping terms", () => {
  const duplicate = validInput();
  duplicate.terms[1].code = duplicate.terms[0].code;
  assert.throws(() => validateAcademicCalendarInput(duplicate), /Duplicate term code/);

  const overlap = validInput();
  overlap.terms[0].startDate = "2026-12-01T00:00:00.000Z";
  assert.throws(() => validateAcademicCalendarInput(overlap), /overlap/);
});

test("academic calendar validation rejects terms outside the academic year", () => {
  const invalid = validInput();
  invalid.terms[0].endDate = "2027-08-01T00:00:00.000Z";
  assert.throws(() => validateAcademicCalendarInput(invalid), /within its academic calendar/);
});

test("academic calendar validation rejects excessive terms and malformed codes", () => {
  const malformed = validInput();
  malformed.academicYearCode = "lowercase";
  assert.throws(() => validateAcademicCalendarInput(malformed), BadRequestException);

  const excessive = validInput();
  excessive.terms = Array.from({ length: 17 }, (_, index) => ({
    code: `T${index}`,
    name: `Term ${index}`,
    startDate: "2026-08-01T00:00:00.000Z",
    endDate: "2026-08-02T00:00:00.000Z"
  }));
  assert.throws(() => validateAcademicCalendarInput(excessive), /no more than 16 terms/);
});


test("calendar term update payload requires exactly terms and a canonical version token", () => {
  const valid = {
    terms: [],
    expectedUpdatedAt: "2026-01-01T00:00:00.000Z"
  };
  assert.doesNotThrow(() => validateUpdateAcademicCalendarTermsInput(valid));
  assert.throws(() => validateUpdateAcademicCalendarTermsInput({ terms: [] }), BadRequestException);
  assert.throws(() => validateUpdateAcademicCalendarTermsInput({ ...valid, tenantId: "other" }), BadRequestException);
  assert.throws(() => validateUpdateAcademicCalendarTermsInput({ ...valid, expectedUpdatedAt: "not-a-date" }), BadRequestException);
  assert.throws(() => validateUpdateAcademicCalendarTermsInput({ ...valid, terms: {} }), BadRequestException);
});
