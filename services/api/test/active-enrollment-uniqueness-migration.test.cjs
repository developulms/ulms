const test = require("node:test");
const assert = require("node:assert/strict");
const { activeEnrollmentUniquenessMigration } = require("../dist/database/migrations/0029-active-enrollment-uniqueness");
const { ULMS_MIGRATIONS } = require("../dist/database/migrations/registry");

test("active enrollment uniqueness migration follows curriculum migration", () => {
  const curriculumIndex = ULMS_MIGRATIONS.findIndex(item => item.version === "0028");
  const enrollmentIndex = ULMS_MIGRATIONS.findIndex(item => item.version === "0029");
  assert.ok(curriculumIndex >= 0);
  assert.equal(enrollmentIndex, curriculumIndex + 1);
  assert.equal(ULMS_MIGRATIONS[enrollmentIndex].checksum, activeEnrollmentUniquenessMigration.checksum);
});

test("active enrollment uniqueness is tenant and offering scoped and excludes archived registrations", async () => {
  const indexes = [];
  await activeEnrollmentUniquenessMigration.up({
    collection: name => ({
      createIndex: async (keys, options) => indexes.push({ name, keys, options })
    })
  });
  assert.equal(indexes.length, 1);
  assert.equal(indexes[0].name, "tenant_resource_registry");
  assert.deepEqual(indexes[0].keys, {
    tenantId: 1, parentResourceType: 1, parentResourceId: 1, studentResourceId: 1
  });
  assert.equal(indexes[0].options.unique, true);
  assert.deepEqual(indexes[0].options.partialFilterExpression, {
    resourceType: "enrollment", status: "active", studentResourceId: { $type: "string" }
  });
});
