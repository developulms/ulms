const test = require("node:test");
const assert = require("node:assert/strict");
const { validateOrganizationInput } = require("../dist/academic/organization.validation");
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
