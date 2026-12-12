const test = require("node:test");
const assert = require("node:assert/strict");
const { academicCourseOfferingCapacityMigration } = require("../dist/database/migrations/0031-academic-course-offering-capacity");
const { ULMS_MIGRATIONS } = require("../dist/database/migrations/registry");

test("course offering capacity migration upgrades the strict validator without changing an applied migration", async () => {
  const commands = [];
  await academicCourseOfferingCapacityMigration.up({
    command: async value => { commands.push(value); }
  });
  assert.equal(commands.length, 1);
  assert.equal(commands[0].collMod, "academic_course_offerings");
  assert.equal(commands[0].validationLevel, "strict");
  assert.equal(commands[0].validationAction, "error");
  assert.deepEqual(commands[0].validator.$jsonSchema.properties.maxEnrollment, {
    bsonType: ["int", "long", "null"], minimum: 1, maximum: 100000
  });
  const previous = ULMS_MIGRATIONS.findIndex(migration => migration.version === "0030");
  const capacity = ULMS_MIGRATIONS.findIndex(migration => migration.version === "0031");
  assert.equal(capacity, previous + 1);
  assert.equal(ULMS_MIGRATIONS[capacity].checksum, academicCourseOfferingCapacityMigration.checksum);
});
