const test = require("node:test");
const assert = require("node:assert/strict");
const { BadRequestException } = require("@nestjs/common");
const { validateCreateAcademicCalendarPolicy } = require("../dist/academic/policies/calendar-policy.input");

function valid() {
  return {
    policyCode: "STANDARD", name: "Standard policy", timezone: "Europe/Amsterdam",
    effectiveFrom: "2026-01-01T00:00:00.000Z", effectiveTo: null,
    academicYearBoundary: { month: 9, day: 1 },
    termRules: { minimumTerms: 2, maximumTerms: 4, minimumDurationDays: 30, maximumDurationDays: 180, minimumGapDays: 0, maximumGapDays: 30 },
    registrationWindowDays: 30, examinationWindowDays: 14, holidays: []
  };
}

test("calendar policy input normalizes canonical dates and bounded rules", () => {
  const result = validateCreateAcademicCalendarPolicy(valid());
  assert.equal(result.policyCode, "STANDARD");
  assert.ok(result.effectiveFrom instanceof Date);
  assert.equal(result.effectiveTo, null);
  assert.deepEqual(result.academicYearBoundary, { month: 9, day: 1 });
});

test("calendar policy input rejects unsupported keys and inconsistent term bounds", () => {
  assert.throws(() => validateCreateAcademicCalendarPolicy({ ...valid(), tenantId: "forged" }), BadRequestException);
  assert.throws(() => validateCreateAcademicCalendarPolicy({ ...valid(), termRules: { ...valid().termRules, minimumTerms: 5 } }), BadRequestException);
});

test("calendar policy input rejects impossible boundaries and invalid effectivity ranges", () => {
  assert.throws(() => validateCreateAcademicCalendarPolicy({ ...valid(), academicYearBoundary: { month: 2, day: 30 } }), BadRequestException);
  assert.throws(() => validateCreateAcademicCalendarPolicy({ ...valid(), effectiveTo: "2025-12-31T00:00:00.000Z" }), BadRequestException);
});

test("calendar policy input rejects duplicate and reversed holidays", () => {
  const holiday = { code: "NY", name: "New Year", startDate: "2026-01-01T00:00:00.000Z", endDate: "2026-01-01T23:59:59.000Z" };
  assert.throws(() => validateCreateAcademicCalendarPolicy({ ...valid(), holidays: [holiday, holiday] }), BadRequestException);
  assert.throws(() => validateCreateAcademicCalendarPolicy({ ...valid(), holidays: [{ ...holiday, endDate: "2025-12-31T00:00:00.000Z" }] }), BadRequestException);
});
