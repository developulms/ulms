const test = require("node:test");
const assert = require("node:assert/strict");
const { readFile } = require("node:fs/promises");
const path = require("node:path");

const root = path.join(__dirname, "../src");

test("learning gradebook is mounted with tenant authorization, outbox and migration foundations", async () => {
  const [moduleSource, controller, service, registry, migration] = await Promise.all([
    readFile(path.join(root, "learning/learning.module.ts"), "utf8"),
    readFile(path.join(root, "learning/learning-gradebook.controller.ts"), "utf8"),
    readFile(path.join(root, "learning/learning-gradebook.service.ts"), "utf8"),
    readFile(path.join(root, "database/migrations/registry.ts"), "utf8"),
    readFile(path.join(root, "database/migrations/0059-learning-assignment-gradebooks.ts"), "utf8")
  ]);
  assert.match(moduleSource, /LearningGradebookController/);
  assert.match(moduleSource, /LearningGradebookService/);
  assert.match(controller, /learning\.gradebook\.read/);
  assert.match(controller, /learning\.gradebook\.manage/);
  assert.match(controller, /learning\.gradebook\.grade/);
  assert.match(service, /TenantMongoCollectionFactory/);
  assert.match(service, /withTransaction/);
  assert.match(service, /learning\.gradebook\.submission\.graded/);
  assert.match(registry, /learningAssignmentGradebooksMigration/);
  assert.match(migration, /version: "0059"/);
  assert.match(migration, /uq_learning_assignment_grade_entry/);
});
