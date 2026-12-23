const test = require("node:test");
const assert = require("node:assert/strict");
const { resolveTenantLifecycleTransition } = require("../dist/tenancy/tenant-lifecycle-policy");

test("tenant lifecycle policy exposes only transitions used by the privileged registry workflow", () => {
  assert.deepEqual(
    resolveTenantLifecycleTransition({ currentStatus: "provisioning", action: "activate" }),
    { previousStatus: "provisioning", status: "active", action: "activate" }
  );
  assert.deepEqual(
    resolveTenantLifecycleTransition({ currentStatus: "active", action: "suspend", reason: "Security review approved" }),
    { previousStatus: "active", status: "suspended", action: "suspend", reason: "Security review approved" }
  );
});

test("terminal tenant states cannot be reopened or changed", () => {
  assert.throws(() => resolveTenantLifecycleTransition({ currentStatus: "archived", action: "reactivate" }));
  assert.throws(() => resolveTenantLifecycleTransition({ currentStatus: "archived", action: "suspend" }));
});
