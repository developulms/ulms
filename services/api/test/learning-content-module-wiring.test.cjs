const test = require("node:test");
const assert = require("node:assert/strict");
const { readFile } = require("node:fs/promises");
const path = require("node:path");
const root = path.join(__dirname, "../src");

test("versioned learning content uses tenant, authorization, transaction and outbox foundations", async () => {
  const [moduleSource, controller, service, migration, registry] = await Promise.all([
    readFile(path.join(root, "learning/learning.module.ts"), "utf8"),
    readFile(path.join(root, "learning/learning-content.controller.ts"), "utf8"),
    readFile(path.join(root, "learning/learning-content.service.ts"), "utf8"),
    readFile(path.join(root, "database/migrations/0060-learning-content.ts"), "utf8"),
    readFile(path.join(root, "database/migrations/registry.ts"), "utf8")
  ]);
  assert.match(moduleSource, /LearningContentController/);
  assert.match(moduleSource, /LearningContentService/);
  assert.match(controller, /learning\.content\.manage/);
  assert.match(controller, /learning\.content\.publish/);
  assert.match(service, /TenantMongoCollectionFactory/);
  assert.match(service, /withTransaction/);
  assert.match(service, /learning\.content\.published/);
  assert.match(service, /superseded/);
  assert.match(migration, /version: "0060"/);
  assert.match(migration, /uq_learning_content_version/);
  assert.match(registry, /learningContentMigration/);
});
