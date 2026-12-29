const test = require("node:test");
const assert = require("node:assert/strict");
const { validateAcademicCalendarInput, validateUpdateAcademicCalendarTermsInput, validateUpdateAcademicCalendarMetadataInput, validateAcademicCalendarLifecycleInput, validateCancelAcademicTermInput, validateRegisterAcademicTermDependencyInput, validateReleaseAcademicTermDependencyInput, validateRestoreAcademicCalendarRevisionInput } = require("../dist/academic/calendar.validation");
const { BadRequestException } = require("@nestjs/common");

const validInput = () => ({
  academicYearCode: "2027_2028",
  name: "Academic Year 2027/2028",
  timezone: "Africa/Kampala",
  startDate: "2027-08-01T00:00:00.000Z",
  endDate: "2028-07-31T23:59:59.999Z",
  terms: [
    { code: "SEM1", name: "Semester One", startDate: "2027-08-01T00:00:00.000Z", endDate: "2027-12-15T00:00:00.000Z" },
    { code: "SEM2", name: "Semester Two", startDate: "2028-01-10T00:00:00.000Z", endDate: "2028-05-30T00:00:00.000Z" }
  ]
});

test("academic calendar validation normalizes bounded non-overlapping terms", () => {
  const value = validateAcademicCalendarInput(validInput());
  assert.equal(value.academicYearCode, "2027_2028");
  assert.equal(value.timezone, "Africa/Kampala");
  assert.equal(value.terms.length, 2);
  assert.ok(value.terms[0].startDate instanceof Date);
  assert.equal(value.terms[0].status, "scheduled");
});

test("academic calendar validation rejects Proxy-backed payloads before invoking traps", () => {
  const recordTrap = () => { throw new Error("calendar proxy trap must not run"); };
  const proxiedRecord = new Proxy(validInput(), { get: recordTrap });
  assert.throws(() => validateAcademicCalendarInput(proxiedRecord), BadRequestException);

  const proxiedTerms = new Proxy(validInput().terms, { get: recordTrap });
  assert.throws(() => validateAcademicCalendarInput({ ...validInput(), terms: proxiedTerms }), BadRequestException);

  const proxiedTerm = new Proxy(validInput().terms[0], { get: recordTrap });
  assert.throws(() => validateAcademicCalendarInput({ ...validInput(), terms: [proxiedTerm] }), BadRequestException);
});

test("academic calendar validation rejects overlapping terms", () => {
  const input = validInput();
  input.terms[1].startDate = "2027-12-01T00:00:00.000Z";
  assert.throws(() => validateAcademicCalendarInput(input), BadRequestException);
});

test("academic calendar validation rejects terms outside the year", () => {
  const input = validInput();
  input.terms[0].startDate = "2027-07-31T00:00:00.000Z";
  assert.throws(() => validateAcademicCalendarInput(input), BadRequestException);
});

test("academic calendar validation rejects duplicate term codes and excessive terms", () => {
  const duplicate = validInput();
  duplicate.terms[1].code = duplicate.terms[0].code;
  assert.throws(() => validateAcademicCalendarInput(duplicate), BadRequestException);

  const excessive = validInput();
  excessive.terms = Array.from({ length: 17 }, (_, index) => ({
    code: `T${index}`,
    name: `Term ${index}`,
    startDate: "2027-08-01T00:00:00.000Z",
    endDate: "2027-08-02T00:00:00.000Z"
  }));
  assert.throws(() => validateAcademicCalendarInput(excessive), BadRequestException);
});


test("academic calendar term update validation requires a canonical version and exact fields", () => {
  const valid = {
    terms: validInput().terms,
    expectedUpdatedAt: "2026-12-10T07:00:00.000Z"
  };
  assert.doesNotThrow(() => validateUpdateAcademicCalendarTermsInput(valid));
  assert.throws(() => validateUpdateAcademicCalendarTermsInput({
    ...valid,
    tenantId: "university-b"
  }), BadRequestException);
  assert.throws(() => validateUpdateAcademicCalendarTermsInput({
    terms: valid.terms
  }), BadRequestException);
  assert.throws(() => validateUpdateAcademicCalendarTermsInput({
    ...valid,
    expectedUpdatedAt: "not-a-date"
  }), BadRequestException);
});


test("academic calendar metadata update validation requires exact fields and canonical version", () => {
  const valid = {
    academicYearCode: "AY_2026_27",
    name: "Academic Year 2026/27 Revised",
    timezone: "Europe/Amsterdam",
    startDate: "2026-08-01T00:00:00.000Z",
    endDate: "2027-07-31T23:59:59.999Z",
    expectedUpdatedAt: "2026-12-10T07:00:00.000Z"
  };
  assert.doesNotThrow(() => validateUpdateAcademicCalendarMetadataInput(valid));
  assert.throws(() => validateUpdateAcademicCalendarMetadataInput({ ...valid, tenantId: "university-b" }), BadRequestException);
  assert.throws(() => validateUpdateAcademicCalendarMetadataInput({ ...valid, timezone: "Not/A_Timezone" }), BadRequestException);
  assert.throws(() => validateUpdateAcademicCalendarMetadataInput({ ...valid, expectedUpdatedAt: "not-a-date" }), BadRequestException);
});


test("academic calendar lifecycle validation accepts only a canonical version token", () => {
  assert.doesNotThrow(() => validateAcademicCalendarLifecycleInput({
    expectedUpdatedAt: "2026-12-10T07:00:00.000Z"
  }));
  assert.throws(() => validateAcademicCalendarLifecycleInput({
    expectedUpdatedAt: "not-a-date"
  }), BadRequestException);
  assert.throws(() => validateAcademicCalendarLifecycleInput({
    expectedUpdatedAt: "2026-12-10T07:00:00.000Z",
    tenantId: "university-b"
  }), BadRequestException);
});


test("term cancellation and dependency lifecycle payloads are strict and reject control characters", () => {
  assert.doesNotThrow(() => validateCancelAcademicTermInput({
    expectedUpdatedAt: "2026-02-01T00:00:00.000Z",
    reason: "Institutional delivery dates were formally revised."
  }));
  assert.throws(() => validateCancelAcademicTermInput({
    expectedUpdatedAt: "2026-02-01T00:00:00.000Z",
    reason: "Short"
  }), BadRequestException);
  assert.throws(() => validateCancelAcademicTermInput({
    expectedUpdatedAt: "2026-02-01T00:00:00.000Z",
    reason: "Institutional delivery dates were revised." + String.fromCharCode(0)
  }), BadRequestException);
  assert.doesNotThrow(() => validateRegisterAcademicTermDependencyInput({
    dependencyType: "timetable", dependencyId: "timetable-001"
  }));
  assert.throws(() => validateRegisterAcademicTermDependencyInput({
    dependencyType: "timetable", dependencyId: "timetable-001" + String.fromCharCode(0)
  }), BadRequestException);
  assert.throws(() => validateRegisterAcademicTermDependencyInput({
    dependencyType: "unknown", dependencyId: "timetable-001"
  }), BadRequestException);
  assert.doesNotThrow(() => validateReleaseAcademicTermDependencyInput({
    reason: "The linked timetable was formally withdrawn."
  }));
  assert.throws(() => validateReleaseAcademicTermDependencyInput({
    reason: "short"
  }), BadRequestException);
});


test("calendar revision restore input requires a strict source, canonical token and reason", () => {
  const valid = {
    sourceRevisionId: "revision-123",
    expectedUpdatedAt: "2026-02-01T00:00:00.000Z",
    reason: "The academic office approved restoration of the earlier draft schedule."
  };
  assert.doesNotThrow(() => validateRestoreAcademicCalendarRevisionInput(valid));
  assert.throws(() => validateRestoreAcademicCalendarRevisionInput({
    ...valid, expectedUpdatedAt: "2026-02-01"
  }), BadRequestException);
  assert.throws(() => validateRestoreAcademicCalendarRevisionInput({
    ...valid, reason: "short"
  }), BadRequestException);
  assert.throws(() => validateRestoreAcademicCalendarRevisionInput({
    ...valid, extra: true
  }), BadRequestException);
  assert.throws(() => validateRestoreAcademicCalendarRevisionInput({
    ...valid, sourceRevisionId: "revision-123" + String.fromCharCode(0)
  }), BadRequestException);
});


test("academic term registration and examination windows require ordered date pairs", () => {
  const withWindows = validInput();
  withWindows.terms[0].registrationStartDate = "2027-07-20T00:00:00.000Z";
  withWindows.terms[0].registrationEndDate = "2027-07-31T23:59:59.999Z";
  withWindows.terms[0].examinationStartDate = "2027-12-21T00:00:00.000Z";
  withWindows.terms[0].examinationEndDate = "2027-12-30T23:59:59.999Z";
  const normalized = validateAcademicCalendarInput(withWindows);
  assert.ok(normalized.terms[0].registrationStartDate instanceof Date);
  assert.ok(normalized.terms[0].registrationEndDate instanceof Date);
  assert.ok(normalized.terms[0].examinationStartDate instanceof Date);
  assert.ok(normalized.terms[0].examinationEndDate instanceof Date);

  const missingRegistrationEnd = validInput();
  missingRegistrationEnd.terms[0].registrationStartDate = "2027-07-20T00:00:00.000Z";
  assert.throws(() => validateAcademicCalendarInput(missingRegistrationEnd), /requires both start and end dates/);

  const registrationAfterTermStart = validInput();
  registrationAfterTermStart.terms[0].registrationStartDate = "2027-08-02T00:00:00.000Z";
  registrationAfterTermStart.terms[0].registrationEndDate = "2027-08-03T00:00:00.000Z";
  assert.throws(() => validateAcademicCalendarInput(registrationAfterTermStart), /registration window must be ordered/);

  const examinationBeforeTermEnd = validInput();
  examinationBeforeTermEnd.terms[0].examinationStartDate = "2027-12-14T00:00:00.000Z";
  examinationBeforeTermEnd.terms[0].examinationEndDate = "2027-12-21T00:00:00.000Z";
  assert.throws(() => validateAcademicCalendarInput(examinationBeforeTermEnd), /examination window must be ordered/);
});
