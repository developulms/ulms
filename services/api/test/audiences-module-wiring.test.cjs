const test = require("node:test");
const assert = require("node:assert/strict");
const { readFile } = require("node:fs/promises");
const path = require("node:path");

const root = path.join(__dirname, "../src");

test("audience targeting is registered with tenant, authorization and outbox foundations", async () => {
  const [moduleSource, controller, service, registry, migration] = await Promise.all([
    readFile(path.join(root, "notifications/notifications.module.ts"), "utf8"),
    readFile(path.join(root, "notifications/audiences.controller.ts"), "utf8"),
    readFile(path.join(root, "notifications/audiences.service.ts"), "utf8"),
    readFile(path.join(root, "database/migrations/registry.ts"), "utf8"),
    readFile(path.join(root, "database/migrations/0057-tenant-audience-segments.ts"), "utf8")
  ]);
  assert.match(moduleSource, /AudiencesController/);
  assert.match(moduleSource, /AudiencesService/);
  assert.match(controller, /communications\/audiences/);
  assert.match(controller, /communications\.audience\.preview/);
  assert.match(service, /TenantMongoCollectionFactory/);
  assert.match(service, /withTransaction/);
  assert.match(service, /communications\.audience\.segment\.created/);
  assert.match(service, /tenantId: context\.tenantId/);
  assert.match(registry, /tenantAudienceSegmentsMigration/);
  assert.match(migration, /validationLevel: "strict"/);
  assert.match(migration, /uq_tenant_audience_segment_name/);
});
