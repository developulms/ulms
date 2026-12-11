const test = require("node:test");
const assert = require("node:assert/strict");
const { evaluatePlatformAdminStepUp } = require("../dist/platform-admin/platform-admin-step-up");

const now = new Date("2026-12-11T06:00:00.000Z");
const policy = { requiredAcr: "urn:ulms:platform-admin:mfa", maxAgeSeconds: 300, now };
const principal = (authenticationContext) => ({
  subjectId: "admin-1",
  tenantIds: ["tenant-a"],
  authenticationContext
});

test("accepts verified recent MFA context with the configured ACR", () => {
  assert.deepEqual(evaluatePlatformAdminStepUp({
    ...policy,
    principal: principal({ acr: policy.requiredAcr, amr: ["pwd", "otp"], authTime: now.getTime() / 1000 - 120 })
  }), { allowed: true, reason: "VERIFIED" });
});

test("accepts an explicit MFA method but rejects a legacy mfaVerified flag alone", () => {
  assert.equal(evaluatePlatformAdminStepUp({
    ...policy,
    principal: principal({ acr: policy.requiredAcr, amr: ["mfa"], authTime: now.getTime() / 1000 })
  }).allowed, true);
  assert.deepEqual(evaluatePlatformAdminStepUp({
    ...policy,
    principal: { subjectId: "admin-1", tenantIds: ["tenant-a"], mfaVerified: true }
  }), { allowed: false, reason: "MISSING_VERIFIED_CONTEXT" });
});

test("fails closed when the step-up policy is missing or outside safe bounds", () => {
  for (const candidate of [
    { requiredAcr: undefined, maxAgeSeconds: 300 },
    { requiredAcr: "   ", maxAgeSeconds: 300 },
    { requiredAcr: policy.requiredAcr, maxAgeSeconds: 59 },
    { requiredAcr: policy.requiredAcr, maxAgeSeconds: 901 },
    { requiredAcr: policy.requiredAcr, maxAgeSeconds: 300.5 }
  ]) {
    assert.equal(evaluatePlatformAdminStepUp({ ...candidate, principal: principal({}), now }).allowed, false);
  }
  assert.deepEqual(evaluatePlatformAdminStepUp({
    ...policy, principal: principal({})
  }), { allowed: false, reason: "INVALID_VERIFIED_CONTEXT" });
});

test("rejects ACR mismatch, weak MFA methods and stale authentication", () => {
  assert.equal(evaluatePlatformAdminStepUp({
    ...policy,
    principal: principal({ acr: "urn:other", amr: ["pwd", "otp"], authTime: now.getTime() / 1000 })
  }).reason, "ACR_MISMATCH");
  assert.equal(evaluatePlatformAdminStepUp({
    ...policy,
    principal: principal({ acr: policy.requiredAcr, amr: ["pwd"], authTime: now.getTime() / 1000 })
  }).reason, "MFA_METHOD_REQUIRED");
  assert.equal(evaluatePlatformAdminStepUp({
    ...policy,
    principal: principal({ acr: policy.requiredAcr, amr: ["mfa"], authTime: now.getTime() / 1000 - 301 })
  }).reason, "STEP_UP_EXPIRED");
});

test("rejects future, malformed, sparse and accessor-backed authentication claims", () => {
  const future = evaluatePlatformAdminStepUp({
    ...policy,
    principal: principal({ acr: policy.requiredAcr, amr: ["mfa"], authTime: now.getTime() / 1000 + 1 })
  });
  assert.equal(future.reason, "AUTHENTICATION_TIME_INVALID");

  const sparse = [];
  sparse[1] = "mfa";
  assert.equal(evaluatePlatformAdminStepUp({
    ...policy,
    principal: principal({ acr: policy.requiredAcr, amr: sparse, authTime: now.getTime() / 1000 })
  }).reason, "INVALID_VERIFIED_CONTEXT");

  let invoked = false;
  const methods = ["mfa"];
  Object.defineProperty(methods, "0", {
    enumerable: true,
    configurable: true,
    get() { invoked = true; return "mfa"; }
  });
  assert.equal(evaluatePlatformAdminStepUp({
    ...policy,
    principal: principal({ acr: policy.requiredAcr, amr: methods, authTime: now.getTime() / 1000 })
  }).reason, "INVALID_VERIFIED_CONTEXT");
  assert.equal(invoked, false);
});

test("does not coerce malformed AMR entries or trust inherited claim values", () => {
  for (const amr of [["mfa", 42], "mfa", ["pwd", " sms "], ["pwd", "x".repeat(65)]]) {
    assert.equal(evaluatePlatformAdminStepUp({
      ...policy,
      principal: principal({ acr: policy.requiredAcr, amr, authTime: now.getTime() / 1000 })
    }).reason, "INVALID_VERIFIED_CONTEXT");
  }
  const inherited = Object.create({ acr: policy.requiredAcr });
  inherited.amr = ["mfa"];
  inherited.authTime = now.getTime() / 1000;
  assert.equal(evaluatePlatformAdminStepUp({
    ...policy, principal: principal(inherited)
  }).reason, "INVALID_VERIFIED_CONTEXT");
});
