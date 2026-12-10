const test = require("node:test");
const assert = require("node:assert/strict");
const { validateOrganizationInput, validateRestoreOrganizationInput, validateUpdateOrganizationInput } = require("../dist/academic/organization.validation");
const { BadRequestException } = require("@nestjs/common");

test("organization validation accepts root campuses and faculties", () => {
  assert.doesNotThrow(() => validateOrganizationInput({ code: "MAIN", name: "Main Campus", type: "campus" }));
  assert.doesNotThrow(() => validateOrganizationInput({ code: "SCI", name: "Faculty of Science", type: "faculty" }));
});

test("organization validation requires departments to have a parent", () => {
  assert.throws(
    () => validateOrganizationInput({ code: "CS", name: "Computer Science", type: "department" }),
    BadRequestException
  );
});

test("organization validation rejects unsupported types and empty parent IDs", () => {
  assert.throws(
    () => validateOrganizationInput({ code: "ROOT", name: "University", type: "institution" }),
    BadRequestException
  );
  assert.throws(
    () => validateOrganizationInput({ code: "SCI", name: "Science", type: "faculty", parentId: " " }),
    BadRequestException
  );
});


test("organization update validation accepts only a name and canonical concurrency timestamp", () => {
  assert.doesNotThrow(() => validateUpdateOrganizationInput({
    name: "Main Campus Updated",
    expectedUpdatedAt: "2026-12-10T07:00:00.000Z"
  }));
});

test("organization update validation rejects privileged fields and malformed timestamps", () => {
  assert.throws(() => validateUpdateOrganizationInput({
    name: "Main Campus",
    expectedUpdatedAt: "2026-12-10T07:00:00.000Z",
    tenantId: "university-b"
  }), BadRequestException);
  assert.throws(() => validateUpdateOrganizationInput({
    name: "Main Campus",
    expectedUpdatedAt: "not-a-date"
  }), BadRequestException);
  assert.throws(() => validateUpdateOrganizationInput({
    name: " ",
    expectedUpdatedAt: "2026-12-10T07:00:00.000Z"
  }), BadRequestException);
});


test("organization restore validation accepts only a canonical concurrency timestamp", () => {
  assert.doesNotThrow(() => validateRestoreOrganizationInput({
    expectedUpdatedAt: "2026-12-10T07:00:00.000Z"
  }));
});

test("organization restore validation rejects extra fields and malformed timestamps", () => {
  assert.throws(() => validateRestoreOrganizationInput({
    expectedUpdatedAt: "2026-12-10T07:00:00.000Z",
    status: "active"
  }), BadRequestException);
  assert.throws(() => validateRestoreOrganizationInput({
    expectedUpdatedAt: "not-a-date"
  }), BadRequestException);
});
