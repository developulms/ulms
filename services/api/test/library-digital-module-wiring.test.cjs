const test = require("node:test");
const assert = require("node:assert/strict");
const { readFile } = require("node:fs/promises");
const path = require("node:path");
const root = path.join(__dirname, "../src");

test("digital library resources are wired through the tenant-scoped library module", async () => {
  const [app, moduleSource, controller, service, types] = await Promise.all([
    readFile(path.join(root, "app.module.ts"), "utf8"),
    readFile(path.join(root, "library/library.module.ts"), "utf8"),
    readFile(path.join(root, "library/library-digital.controller.ts"), "utf8"),
    readFile(path.join(root, "library/library-digital.service.ts"), "utf8"),
    readFile(path.join(root, "library/library-digital.types.ts"), "utf8")
  ]);
  assert.match(app, /LibraryModule/);
  assert.match(moduleSource, /LibraryDigitalController/);
  assert.match(moduleSource, /LibraryDigitalService/);
  assert.match(moduleSource, /TenantContextModule/);
  assert.match(moduleSource, /OutboxModule/);
  assert.match(controller, /library\.digital-resource\.read/);
  assert.match(controller, /library\.digital-resource\.access/);
  assert.match(controller, /library\.digital-resource\.manage/);
  assert.match(service, /TenantMongoCollectionFactory/);
  assert.match(service, /withTransaction/);
  assert.match(service, /library\.digital-resource\.created/);
  assert.match(service, /licenceExpiresAt/);
  assert.match(service, /materialType:"digital"/);
  assert.match(types, /DigitalResourceAccessLevel/);
});

test("digital resource migration is strict, tenant indexed and registered after the catalog", async () => {
  const [migration, registry] = await Promise.all([
    readFile(path.join(root, "database/migrations/0062-library-digital-resources.ts"), "utf8"),
    readFile(path.join(root, "database/migrations/registry.ts"), "utf8")
  ]);
  assert.match(migration, /version:"0062"/);
  assert.match(migration, /validationLevel:"strict"/);
  assert.match(migration, /validationAction:"error"/);
  assert.match(migration, /isDeepStrictEqual/);
  assert.match(migration, /uq_library_digital_resource_catalog_url/);
  assert.match(migration, /ix_library_digital_resource_access_title/);
  assert.match(registry, /libraryDigitalResourcesMigration/);
  assert.match(registry, /libraryCatalogMigration[^\]]*libraryDigitalResourcesMigration/s);
});
