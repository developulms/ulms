const test = require("node:test");
const assert = require("node:assert/strict");
const {
  resolveTenantLifecycleTransition
} = require("../dist/tenancy/tenant-lifecycle-policy");

test("tenant lifecycle permits only explicit forward transitions", () => {
  const cases = [
    ["provisioning", "activate", "active"],
    ["active", "suspend", "suspended"],
    ["suspended", "reactivate", "active"],
    ["active", "archive", "archived"],
    ["suspended", "archive", "archived"]
  ];

  for (const [currentStatus, action, status] of cases) {
    const result = resolveTenantLifecycleTransition({
      currentStatus,
      action,
      reason: ["suspend", "archive"].includes(action) ? "Approved operational reason" : undefined
    });
    assert.equal(result.previousStatus, currentStatus);
    assert.equal(result.status, status);
    assert.equal(Object.isFrozen(result), true);
  }
});

test("tenant lifecycle rejects invalid and terminal transitions", () => {
  const invalid = [
    { currentStatus: "provisioning", action: "suspend" },
    { currentStatus: "provisioning", action: "archive" },
    { currentStatus: "active", action: "activate" },
    { currentStatus: "active", action: "reactivate" },
    { currentStatus: "archived", action: "reactivate" },
    { currentStatus: "archived", action: "archive" },
    { currentStatus: "unknown", action: "activate" },
    { currentStatus: "active", action: "unknown" }
  ];

  for (const input of invalid) {
    assert.throws(() => resolveTenantLifecycleTransition(input));
  }
});

test("suspension and archival require a bounded non-empty reason", () => {
  for (const action of ["suspend", "archive"]) {
    for (const reason of [undefined, "", "short", "x".repeat(501)]) {
      assert.throws(() => resolveTenantLifecycleTransition({
        currentStatus: action === "suspend" ? "active" : "active",
        action,
        reason
      }));
    }
  }

  const result = resolveTenantLifecycleTransition({
    currentStatus: "active",
    action: "suspend",
    reason: "  Security review requested  "
  });
  assert.equal(result.reason, "Security review requested");
});

test("activation and reactivation do not accept irrelevant reason text", () => {
  assert.throws(() => resolveTenantLifecycleTransition({
    currentStatus: "provisioning",
    action: "activate",
    reason: "  "
  }));
});
