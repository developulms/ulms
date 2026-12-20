const test = require("node:test");
const assert = require("node:assert/strict");
const { readFile } = require("node:fs/promises");
const path = require("node:path");

const root = path.join(__dirname, "../src");

test("notice audience endpoints and service are mounted on shared tenant and outbox foundations", async () => {
  const [moduleSource, controller, service, registry, migration] = await Promise.all([
    readFile(path.join(root, "notifications/notifications.module.ts"), "utf8"),
    readFile(path.join(root, "notifications/audiences.controller.ts"), "utf8"),
    readFile(path.join(root, "notifications/audiences.service.ts"), "utf8"),
    readFile(path.join(root, "database/migrations/registry.ts"), "utf8"),
    readFile(path.join(root, "database/migrations/0057-tenant-notice-audiences.ts"), "utf8")
  ]);
  assert.match(moduleSource, /NoticeAudiencesController/);
  assert.match(moduleSource, /NoticeAudiencesService/);
  assert.match(controller, /communications\.audience\.read/);
  assert.match(controller, /communications\.audience\.manage/);
  assert.match(service, /TenantMongoCollectionFactory/);
  assert.match(service, /withTransaction/);
  assert.match(service, /communications\.audience\.created/);
  assert.match(registry, /tenantNoticeAudiencesMigration/);
  assert.match(migration, /version: "0057"/);
  assert.match(migration, /uq_tenant_notice_audience/);
});
