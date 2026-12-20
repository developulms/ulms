const test = require("node:test");
const assert = require("node:assert/strict");
const { readFile } = require("node:fs/promises");
const path = require("node:path");

const root = path.join(__dirname, "../src");

test("academic organization API is registered as an application module", async () => {
  const [app, moduleSource] = await Promise.all([
    readFile(path.join(root, "app.module.ts"), "utf8"),
    readFile(path.join(root, "academic/academic-organization.module.ts"), "utf8")
  ]);
  assert.match(app, /import\s*\{\s*AcademicOrganizationModule\s*\}\s*from\s*["']\.\/academic\/academic-organization\.module["']/);
  assert.match(app, /imports:\s*\[[^\]]*AcademicOrganizationModule/s);
  assert.match(moduleSource, /controllers:\s*\[AcademicOrganizationController\]/);
  assert.match(moduleSource, /providers:\s*\[AcademicOrganizationService\]/);
  for (const dependency of ["MongoModule", "TenantContextModule", "OutboxModule"]) {
    assert.ok(moduleSource.includes(dependency), "Missing module dependency " + dependency);
  }
});

test("academic organization lifecycle routes and dedicated permissions remain exposed", async () => {
  const controller = await readFile(path.join(root, "academic/academic-organization.controller.ts"), "utf8");
  for (const route of [
    '@Controller("academic/organizations")', '@Post()', '@Patch(":organizationId")',
    '@Patch(":organizationId/reparent")', '@Patch(":organizationId/archive")',
    '@Patch(":organizationId/restore")', '@Get()', '@Get(":organizationId")'
  ]) assert.ok(controller.includes(route), "Missing route " + route);
  for (const permission of [
    "academic.organization.create", "academic.organization.update", "academic.organization.reparent",
    "academic.organization.archive", "academic.organization.restore", "academic.organization.read"
  ]) assert.ok(controller.includes(permission), "Missing permission " + permission);
});
