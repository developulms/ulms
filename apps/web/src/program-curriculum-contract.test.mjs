import test from "node:test";
import assert from "node:assert/strict";
import {
  isAcademicProgram,
  isAcademicProgramList,
  isAcademicCurriculum,
  isAcademicCurriculumList
} from "./program-curriculum-contract.mjs";

const program = {
  _id: "program-1", tenantId: "tenant-1", code: "BSC-COMP",
  name: "Bachelor of Computing", departmentId: "department-1",
  awardLevel: "bachelor", durationTerms: 6, status: "active", version: 2, curriculumGuardRevision: 1,
  createdBy: "registrar-1", updatedBy: "registrar-1",
  createdAt: "2026-12-12T10:00:00.000Z", updatedAt: "2026-12-12T10:01:00.000Z"
};
const curriculum = {
  _id: "curriculum-1", tenantId: "tenant-1", programId: "program-1", version: 1,
  name: "Computing curriculum 2027", calendarId: "calendar-2027", termCode: "T1",
  effectiveTermId: "calendar-2027:T1",
  requirements: [
    { courseId: "course-1", courseCode: "CS101", courseTitle: "Introduction to Computing", credits: 3, requirementType: "required", termSequence: 1 },
    { courseId: "course-2", courseCode: "MA101", courseTitle: "Applied Mathematics", credits: 4, requirementType: "elective", termSequence: 2 }
  ],
  totalCredits: 7, status: "published", createdBy: "registrar-1", updatedBy: "registrar-1",
  createdAt: "2026-12-12T10:00:00.000Z", updatedAt: "2026-12-12T10:01:00.000Z",
  publishedAt: "2026-12-12T10:01:00.000Z", publishedBy: "registrar-1"
};

test("program contracts validate bounded tenant-scoped metadata and list uniqueness", () => {
  assert.equal(isAcademicProgram(program), true);
  assert.equal(isAcademicProgramList({ items: [program], limit: 100 }), true);
  assert.equal(isAcademicProgramList({ items: [program, program], limit: 100 }), false);
  assert.equal(isAcademicProgram({ ...program, tenantId: undefined }), false);
  assert.equal(isAcademicProgram({ ...program, status: "published" }), false);
});

test("curriculum contracts verify version, effective term, unique course requirements and credit totals", () => {
  assert.equal(isAcademicCurriculum(curriculum, "program-1"), true);
  assert.equal(isAcademicCurriculumList({ programId: "program-1", items: [curriculum], limit: 100 }, "program-1"), true);
  assert.equal(isAcademicCurriculum(curriculum, "program-2"), false);
  assert.equal(isAcademicCurriculum({ ...curriculum, totalCredits: 8 }, "program-1"), false);
  assert.equal(isAcademicCurriculum({
    ...curriculum, requirements: [curriculum.requirements[0], curriculum.requirements[0]]
  }, "program-1"), false);
  assert.equal(isAcademicCurriculum({
    ...curriculum, effectiveTermId: "other-calendar:T1"
  }, "program-1"), false);
});

test("retired curriculum requires complete retirement provenance", () => {
  const retired = {
    ...curriculum, status: "retired",
    retiredAt: "2026-12-12T11:00:00.000Z",
    retiredBy: "registrar-1",
    retirementReason: "Approved replacement curriculum."
  };
  delete retired.publishedAt;
  delete retired.publishedBy;
  assert.equal(isAcademicCurriculum(retired, "program-1"), true);
  assert.equal(isAcademicCurriculum({ ...retired, retirementReason: "no" }, "program-1"), false);
});
