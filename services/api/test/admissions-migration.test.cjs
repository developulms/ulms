const test = require("node:test");
const assert = require("node:assert/strict");
const { admissionsApplicationsMigration } = require("../dist/database/migrations/0030-admissions-applications");
const { ULMS_MIGRATIONS } = require("../dist/database/migrations/registry");

test("admissions migration follows active enrolment uniqueness", () => {
  const enrollment = ULMS_MIGRATIONS.findIndex(item => item.version === "0029");
  const admissions = ULMS_MIGRATIONS.findIndex(item => item.version === "0030");
  assert.ok(enrollment >= 0);
  assert.equal(admissions, enrollment + 1);
  assert.equal(ULMS_MIGRATIONS[admissions].checksum, admissionsApplicationsMigration.checksum);
});

test("admissions migration creates strict tenant collections and uniqueness/review indexes", async () => {
  const created = [];
  const indexes = [];
  const database = {
    listCollections: () => ({ next: async () => null }),
    createCollection: async (name, options) => { created.push({ name, options }); },
    collection: name => ({ createIndex: async (keys, options) => indexes.push({ collection: name, keys, options }) })
  };
  await admissionsApplicationsMigration.up(database);
  assert.deepEqual(created.map(item => item.name), ["admissions_intakes", "admission_applications"]);
  assert.ok(created.every(item => item.options.validationLevel === "strict" && item.options.validationAction === "error"));
  assert.equal(indexes.length, 5);
  assert.ok(indexes.some(item => item.collection === "admissions_intakes" && item.options.unique));
  assert.ok(indexes.some(item => item.collection === "admission_applications" && item.options.unique));
  assert.ok(indexes.some(item => item.options.name === "ix_admission_application_review_queue"));
  assert.ok(indexes.some(item => item.options.name === "ix_admission_application_self_history"));
});
