const test = require("node:test");
const assert = require("node:assert/strict");
const { readFile } = require("node:fs/promises");
const path = require("node:path");
const root = path.join(__dirname, "../src");

test("course activities use tenant authorization, completion, outbox and strict MongoDB migrations", async () => {
  const [moduleSource, controller, service, migration, registry] = await Promise.all([
    readFile(path.join(root, "learning/learning.module.ts"), "utf8"),
    readFile(path.join(root, "learning/learning-activity.controller.ts"), "utf8"),
    readFile(path.join(root, "learning/learning-activity.service.ts"), "utf8"),
    readFile(path.join(root, "database/migrations/0061-learning-activities.ts"), "utf8"),
    readFile(path.join(root, "database/migrations/registry.ts"), "utf8")
  ]);
  assert.match(moduleSource, /LearningActivityController/);
  assert.match(controller, /learning\.activity\.self\.complete/);
  assert.match(service, /TenantMongoCollectionFactory/);
  assert.match(service, /learning\.activity\.completed/);
  assert.match(service, /completionState/);
  assert.match(service, /activeOffering/);
  assert.match(migration, /version: "0061"/);
  assert.match(migration, /uq_learning_activity_student_completion/);
  assert.match(registry, /learningActivitiesMigration/);
});
