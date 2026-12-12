const test = require("node:test");
const assert = require("node:assert/strict");
const { BadRequestException } = require("@nestjs/common");
const {
  validateCreateAcademicProgram,
  validateUpdateAcademicProgram,
  validateProgramLifecycle,
  validateArchiveAcademicProgram,
  validateCreateAcademicCurriculum,
  validateUpdateAcademicCurriculum,
  validateCurriculumLifecycle,
  validateRetireAcademicCurriculum
} = require("../dist/academic/program-curriculum.validation");

const timestamp = "2026-12-12T10:00:00.000Z";
const program = {
  code: "BSC-COMP",
  name: "Bachelor of Computing",
  departmentId: "department-1",
  awardLevel: "bachelor",
  durationTerms: 6
};
const curriculum = {
  name: "Computing curriculum 2027",
  calendarId: "calendar-2027",
  termCode: "T1",
  requirements: [
    { courseId: "course-1", requirementType: "required", termSequence: 1 },
    { courseId: "course-2", requirementType: "elective", termSequence: 2 }
  ]
};

test("academic program creation accepts bounded institutional metadata", () => {
  assert.doesNotThrow(() => validateCreateAcademicProgram(program));
  assert.throws(() => validateCreateAcademicProgram({ ...program, code: "bsc-comp" }), BadRequestException);
  assert.throws(() => validateCreateAcademicProgram({ ...program, durationTerms: 0 }), BadRequestException);
  assert.throws(() => validateCreateAcademicProgram({ ...program, awardLevel: "unapproved" }), BadRequestException);
  assert.throws(() => validateCreateAcademicProgram({ ...program, tenantId: "other-tenant" }), BadRequestException);
});

test("program update requires a canonical optimistic-concurrency timestamp", () => {
  assert.doesNotThrow(() => validateUpdateAcademicProgram({ ...program, expectedUpdatedAt: timestamp }));
  assert.throws(() => validateUpdateAcademicProgram({ ...program, expectedUpdatedAt: "yesterday" }), BadRequestException);
});

test("program lifecycle and archive require exact payloads and reasoned decisions", () => {
  assert.doesNotThrow(() => validateProgramLifecycle({ expectedUpdatedAt: timestamp }));
  assert.doesNotThrow(() => validateArchiveAcademicProgram({ expectedUpdatedAt: timestamp, reason: "Program replaced by approved academic structure." }));
  assert.throws(() => validateArchiveAcademicProgram({ expectedUpdatedAt: timestamp, reason: "no" }), BadRequestException);
});

test("curriculum requirements must be unique, bounded and assigned within program duration", () => {
  assert.doesNotThrow(() => validateCreateAcademicCurriculum(curriculum));
  assert.throws(() => validateCreateAcademicCurriculum({ ...curriculum, requirements: [curriculum.requirements[0], curriculum.requirements[0]] }), BadRequestException);
  assert.throws(() => validateCreateAcademicCurriculum({ ...curriculum, requirements: [{ ...curriculum.requirements[0], termSequence: 25 }] }), BadRequestException);
  assert.throws(() => validateCreateAcademicCurriculum({ ...curriculum, requirements: [] }), BadRequestException);
  assert.throws(() => validateCreateAcademicCurriculum({ ...curriculum, requirements: [{ ...curriculum.requirements[0], extra: true }] }), BadRequestException);
});

test("curriculum update and publication use exact optimistic concurrency payloads", () => {
  assert.doesNotThrow(() => validateUpdateAcademicCurriculum({ ...curriculum, expectedUpdatedAt: timestamp }));
  assert.doesNotThrow(() => validateCurriculumLifecycle({ expectedUpdatedAt: timestamp }));
  assert.doesNotThrow(() => validateRetireAcademicCurriculum({ expectedUpdatedAt: timestamp, reason: "Approved curriculum supersession." }));
  assert.throws(() => validateRetireAcademicCurriculum({ expectedUpdatedAt: timestamp, reason: "bad" }), BadRequestException);
});
