const test = require("node:test");
const assert = require("node:assert/strict");
const { readFile } = require("node:fs/promises");
const path = require("node:path");

const root = path.join(__dirname, "../src");

test("library catalog module is registered and uses tenant/outbox foundations", async () => {
  const [app, moduleSource, controller, service] = await Promise.all([
    readFile(path.join(root, "app.module.ts"), "utf8"),
    readFile(path.join(root, "library/library.module.ts"), "utf8"),
    readFile(path.join(root, "library/library.controller.ts"), "utf8"),
    readFile(path.join(root, "library/library.service.ts"), "utf8")
  ]);
  assert.match(app, /LibraryModule/);
  assert.match(moduleSource, /MongoModule/);
  assert.match(moduleSource, /TenantContextModule/);
  assert.match(moduleSource, /OutboxModule/);
  assert.match(controller, /@Controller\("library\/catalog"\)/);
  assert.match(controller, /library.catalog.read/);
  assert.match(controller, /library.catalog.create/);
  assert.match(service, /TenantMongoCollectionFactory/);
  assert.match(service, /withTransaction/);
  assert.match(service, /library.catalog.record.created/);
});
