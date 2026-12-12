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
  const backfilled = [];
  const activeOfferings = [{
    _id: "offering-1", tenantId: "tenant-1", code: "CS101-2027",
    title: "Computing", status: "active", createdAt: new Date("2026-12-01T00:00:00.000Z"),
    updatedAt: new Date("2026-12-01T00:00:00.000Z")
  }];
  const resources = {
    findOne: async () => null,
    insertOne: async record => { backfilled.push(record); },
    updateOne: async () => ({ modifiedCount: 1 }),
    createIndex: async (keys, options) => indexes.push({ name: "tenant_resource_registry", keys, options })
  };
  await activeEnrollmentUniquenessMigration.up({
    collection: name => name === "academic_course_offerings"
      ? { find: () => ({ toArray: async () => activeOfferings }) }
      : resources
  });
  assert.equal(backfilled.length, 1);
  assert.equal(backfilled[0].tenantId, "tenant-1");
  assert.equal(backfilled[0].resourceType, "course_offering");
  assert.equal(backfilled[0].resourceId, "offering-1");
  assert.equal(backfilled[0].createdBy, "migration-0029");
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
