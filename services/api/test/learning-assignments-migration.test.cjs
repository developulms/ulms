const test = require("node:test");
const assert = require("node:assert/strict");
const { learningAssignmentsMigration } = require("../dist/database/migrations/0036-learning-assignments");
const { ULMS_MIGRATIONS } = require("../dist/database/migrations/registry");

test("learning assignment migration is registered after platform demo data approvals", () => {
  const prior = ULMS_MIGRATIONS.findIndex(item => item.version === "0035");
  const current = ULMS_MIGRATIONS.findIndex(item => item.version === "0036");
  assert.ok(prior >= 0);
  assert.equal(current, prior + 1);
  assert.equal(ULMS_MIGRATIONS[current].checksum, learningAssignmentsMigration.checksum);
});

test("learning assignment migration creates strict tenant collections and required indexes", async () => {
  const created = [];
  const indexes = [];
  const database = {
    listCollections: () => ({ next: async () => null }),
    createCollection: async (name, options) => { created.push({ name, options }); },
    collection: name => ({ createIndex: async (keys, options) => indexes.push({ collection: name, keys, options }) })
  };
  await learningAssignmentsMigration.up(database);
  assert.deepEqual(created.map(item => item.name), ["learning_assignments", "learning_submissions"]);
  assert.ok(created.every(item => item.options.validationLevel === "strict" && item.options.validationAction === "error"));
  assert.equal(indexes.length, 3);
  assert.ok(indexes.some(item => item.collection === "learning_submissions" && item.options.unique));
  assert.ok(indexes.some(item => item.options.name === "ix_learning_submission_review_queue"));
});
