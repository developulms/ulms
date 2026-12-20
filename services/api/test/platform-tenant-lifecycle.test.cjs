const test = require("node:test");
const assert = require("node:assert/strict");
const { tenantLifecycleTransition, normalizeTenantProvisioningInput } = require("../dist/platform-admin/platform-tenant-lifecycle.service");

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

test("tenant provisioning normalizes only valid canonical identifiers and bounded reasons", () => {
  assert.deepEqual(normalizeTenantProvisioningInput({
    slug: "north-campus",
    name: "North Campus University",
    reason: "Approved institutional onboarding"
  }), {
    slug: "north-campus",
    name: "North Campus University",
    reason: "Approved institutional onboarding"
  });
});

test("tenant provisioning rejects malformed slugs, padded names and missing reasons", () => {
  for (const input of [
    { slug: "North-Campus", name: "North Campus", reason: "Approved onboarding" },
    { slug: "north campus", name: "North Campus", reason: "Approved onboarding" },
    { slug: "north-campus", name: " North Campus", reason: "Approved onboarding" },
    { slug: "north-campus", name: "N", reason: "Approved onboarding" },
    { slug: "north-campus", name: "North Campus", reason: "short" },
    { slug: "north-campus", name: "North Campus", reason: " Approved onboarding" }
  ]) {
    assert.throws(() => normalizeTenantProvisioningInput(input));
  }
});
