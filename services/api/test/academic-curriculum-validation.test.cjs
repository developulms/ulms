const test = require("node:test");
const assert = require("node:assert/strict");
const { BadRequestException } = require("@nestjs/common");
const {
  validateCreateCurriculum, validateUpdateCurriculum, validateCurriculumLifecycle
} = require("../dist/academic/curriculum.validation");

const timestamp = "2026-12-12T10:00:00.000Z";
const valid = {
  title: "Bachelor of Computing 2027",
  effectiveFrom: "2027-09-01",
  requirements: [
    { courseId: "course-1", requirementType: "required", credits: 3 },
    { courseId: "course-2", requirementType: "elective", credits: 4, groupCode: "ELECTIVE-A" }
  ]
};

test("curriculum creation accepts valid versioned requirements", () => {
  assert.doesNotThrow(() => validateCreateCurriculum(valid));
});

test("curriculum validation rejects invalid dates, duplicate courses and unknown properties", () => {
  for (const payload of [
    { ...valid, effectiveFrom: "2027-02-30" },
    { ...valid, effectiveTo: "2027-08-31" },
    { ...valid, requirements: [valid.requirements[0], valid.requirements[0]] },
    { ...valid, requirements: [{ courseId: "course-1", requirementType: "elective", credits: 3 }] },
    { ...valid, requirements: [{ ...valid.requirements[0], tenantId: "other-tenant" }] },
    { ...valid, tenantId: "other-tenant" },
    { ...valid, requirements: [] }
  ]) assert.throws(() => validateCreateCurriculum(payload), BadRequestException);
});

test("curriculum updates require only supported fields and a canonical optimistic version", () => {
  assert.doesNotThrow(() => validateUpdateCurriculum({ ...valid, expectedUpdatedAt: timestamp }));
  assert.throws(() => validateUpdateCurriculum({ ...valid, expectedUpdatedAt: "yesterday" }), BadRequestException);
  assert.throws(() => validateUpdateCurriculum({ ...valid, expectedUpdatedAt: timestamp, status: "published" }), BadRequestException);
});

test("publish and retire actions validate exact payload and retirement reason", () => {
  assert.doesNotThrow(() => validateCurriculumLifecycle({ expectedUpdatedAt: timestamp }));
  assert.throws(() => validateCurriculumLifecycle({ expectedUpdatedAt: timestamp, reason: "unexpected" }), BadRequestException);
  assert.doesNotThrow(() => validateCurriculumLifecycle({ expectedUpdatedAt: timestamp, reason: "Programme review approved retirement." }, true));
  assert.throws(() => validateCurriculumLifecycle({ expectedUpdatedAt: timestamp, reason: "bad" }, true), BadRequestException);
});
