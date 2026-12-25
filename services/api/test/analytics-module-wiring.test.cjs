const test = require("node:test");
const assert = require("node:assert/strict");
const { readFile } = require("node:fs/promises");
const path = require("node:path");
const root = path.join(__dirname, "../src");

test("institutional reporting module and responsive workspace are registered", async () => {
  const [app, moduleSource, controller, service, frontend, workspace] = await Promise.all([
    readFile(path.join(root, "app.module.ts"), "utf8"),
    readFile(path.join(root, "analytics/analytics.module.ts"), "utf8"),
    readFile(path.join(root, "analytics/analytics.controller.ts"), "utf8"),
    readFile(path.join(root, "analytics/analytics.service.ts"), "utf8"),
    readFile(path.join(__dirname, "../../../apps/web/src/App.tsx"), "utf8"),
    readFile(path.join(__dirname, "../../../apps/web/src/InstitutionalReportsWorkspace.tsx"), "utf8")
  ]);
  assert.match(app, /AnalyticsModule/);
  assert.match(moduleSource, /TenantContextModule/);
  assert.match(controller, /@Controller\("analytics\/reports"\)/);
  assert.match(controller, /analytics\.report\.read/);
  assert.match(service, /TenantMongoCollectionFactory/);
  assert.match(service, /forCollection/);
  assert.match(service, /aggregate/);
  assert.match(frontend, /InstitutionalReportsWorkspace/);
  assert.match(frontend, /view==="reporting"/);
  assert.match(workspace, /operational-summary/);
  assert.match(workspace, /enrollment-by-offering/);
});
