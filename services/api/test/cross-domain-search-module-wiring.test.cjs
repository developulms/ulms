const test = require("node:test");
const assert = require("node:assert/strict");
const { readFile } = require("node:fs/promises");
const path = require("node:path");
const root = path.join(__dirname, "../src");

test("cross-domain search is registered as a tenant-context API module", async () => {
  const [app, moduleSource, controller, service, migration, registry] = await Promise.all([
    readFile(path.join(root, "app.module.ts"), "utf8"),
    readFile(path.join(root, "search/search.module.ts"), "utf8"),
    readFile(path.join(root, "search/cross-domain-search.controller.ts"), "utf8"),
    readFile(path.join(root, "search/cross-domain-search.service.ts"), "utf8"),
    readFile(path.join(root, "database/migrations/0063-cross-domain-search-indexes.ts"), "utf8"),
    readFile(path.join(root, "database/migrations/registry.ts"), "utf8")
  ]);
  assert.match(app, /CrossDomainSearchModule/);
  assert.match(moduleSource, /TenantContextModule/);
  assert.match(moduleSource, /CrossDomainSearchController/);
  assert.match(controller, /Controller\("search"\)/);
  assert.match(controller, /cross-domain-search/);
  assert.match(service, /TenantMongoCollectionFactory/);
  assert.match(service, /academic\.course\.read/);
  assert.match(service, /library\.catalog\.read/);
  assert.match(service, /communications\.notice\.read/);
  assert.match(service, /learning\.content\.read/);
  assert.match(service, /status: "published"/);
  assert.match(migration, /version: "0063"/);
  assert.match(migration, /tenantId: 1/);
  assert.match(migration, /default_language: "none"/);
  assert.match(registry, /crossDomainSearchIndexesMigration/);
});
