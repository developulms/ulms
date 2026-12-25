const test = require("node:test");
const assert = require("node:assert/strict");
const { readFile } = require("node:fs/promises");
const path = require("node:path");

const root = path.join(__dirname, "../src");

test("communication templates are mounted on tenant, authorization and outbox foundations", async () => {
  const [moduleSource, controller, service, registry, migration] = await Promise.all([
    readFile(path.join(root, "notifications/notifications.module.ts"), "utf8"),
    readFile(path.join(root, "notifications/templates.controller.ts"), "utf8"),
    readFile(path.join(root, "notifications/templates.service.ts"), "utf8"),
    readFile(path.join(root, "database/migrations/registry.ts"), "utf8"),
    readFile(path.join(root, "database/migrations/0058-tenant-communication-templates.ts"), "utf8")
  ]);
  assert.match(moduleSource, /CommunicationTemplatesController/);
  assert.match(moduleSource, /CommunicationTemplatesService/);
  assert.match(controller, /communications\.template\.read/);
  assert.match(controller, /communications\.template\.manage/);
  assert.match(controller, /communications\.template\.publish/);
  assert.match(service, /TenantMongoCollectionFactory/);
  assert.match(service, /withTransaction/);
  assert.match(service, /communications\.template\.version\.published/);
  assert.match(registry, /tenantCommunicationTemplatesMigration/);
  assert.match(migration, /version: "0058"/);
  assert.match(migration, /uq_tenant_communication_template_version/);
  assert.match(migration, /validationLevel: "strict"/);
});
