const test = require("node:test");
const assert = require("node:assert/strict");
const { tenantLifecycleTransition } = require("../dist/platform-admin/platform-tenant-lifecycle.service");

test("tenant lifecycle allows only explicit forward and recovery transitions", () => {
  assert.equal(tenantLifecycleTransition("provisioning", "active"), true);
  assert.equal(tenantLifecycleTransition("active", "suspended"), true);
  assert.equal(tenantLifecycleTransition("suspended", "active"), true);
  assert.equal(tenantLifecycleTransition("suspended", "archived"), true);
  assert.equal(tenantLifecycleTransition("active", "archived"), false);
  assert.equal(tenantLifecycleTransition("archived", "active"), false);
  assert.equal(tenantLifecycleTransition("archived", "suspended"), false);
  assert.equal(tenantLifecycleTransition("provisioning", "suspended"), false);
});
