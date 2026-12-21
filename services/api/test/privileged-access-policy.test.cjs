const test = require("node:test");
const assert = require("node:assert/strict");
const { definePrivilegedAccessGrant, evaluatePrivilegedAccessGrant } = require("../dist/platform-admin/privileged-access-policy");

const grant = {
  grantId: "grant.restore.001",
  actorId: "admin.alex",
  permission: "platform.backup.restore",
  scope: { kind: "tenant", tenantId: "tenant.north" },
  validFrom: "2026-12-21T04:00:00.000Z",
  validUntil: "2026-12-21T07:00:00.000Z",
  status: "ACTIVE",
  approvedBy: "admin.jordan",
  approvedAt: "2026-12-21T03:59:00.000Z",
  justification: "Restore the tenant backup following an approved recovery incident.",
  requestId: "request.restore.001"
};
const stepUp = { allowed: true, reason: "VERIFIED" };

test("defines immutable, time-bounded, independently approved grants", () => {
  const value = definePrivilegedAccessGrant(grant);
  assert.equal(value.schemaVersion, 1);
  assert.equal(Object.isFrozen(value), true);
  assert.equal(Object.isFrozen(value.scope), true);
  assert.throws(() => definePrivilegedAccessGrant({ ...grant, approvedBy: grant.actorId }), TypeError);
  assert.throws(() => definePrivilegedAccessGrant({ ...grant, validUntil: "2026-12-22T00:00:00.000Z" }), TypeError);
  assert.throws(() => definePrivilegedAccessGrant({ ...grant, tenantId: "tenant.other" }), TypeError);
  assert.throws(() => definePrivilegedAccessGrant({ ...grant, justification: "short" }), TypeError);
});

test("authorizes only the matching actor, permission, scope and fresh step-up decision", () => {
  assert.deepEqual(evaluatePrivilegedAccessGrant({
    principalId: "admin.alex",
    permission: "platform.backup.restore",
    tenantId: "tenant.north",
    grant,
    stepUp,
    now: new Date("2026-12-21T05:00:00.000Z")
  }), { allowed: true, reason: "GRANT_VERIFIED", grantId: "grant.restore.001" });
  assert.equal(evaluatePrivilegedAccessGrant({
    principalId: "admin.other", permission: "platform.backup.restore", tenantId: "tenant.north",
    grant, stepUp, now: new Date("2026-12-21T05:00:00.000Z")
  }).reason, "ACTOR_MISMATCH");
  assert.equal(evaluatePrivilegedAccessGrant({
    principalId: "admin.alex", permission: "platform.secret.manage", tenantId: "tenant.north",
    grant, stepUp, now: new Date("2026-12-21T05:00:00.000Z")
  }).reason, "PERMISSION_MISMATCH");
  assert.equal(evaluatePrivilegedAccessGrant({
    principalId: "admin.alex", permission: "platform.backup.restore", tenantId: "tenant.south",
    grant, stepUp, now: new Date("2026-12-21T05:00:00.000Z")
  }).reason, "SCOPE_MISMATCH");
  assert.equal(evaluatePrivilegedAccessGrant({
    principalId: "admin.alex", permission: "platform.backup.restore", tenantId: "tenant.north",
    grant, stepUp: { allowed: false, reason: "STEP_UP_EXPIRED" }, now: new Date("2026-12-21T05:00:00.000Z")
  }).reason, "STEP_UP_REQUIRED");
});

test("enforces activation and expiry boundaries", () => {
  const before = evaluatePrivilegedAccessGrant({
    principalId: "admin.alex", permission: "platform.backup.restore", tenantId: "tenant.north",
    grant, stepUp, now: new Date("2026-12-21T03:59:59.999Z")
  });
  const expired = evaluatePrivilegedAccessGrant({
    principalId: "admin.alex", permission: "platform.backup.restore", tenantId: "tenant.north",
    grant, stepUp, now: new Date("2026-12-21T07:00:00.000Z")
  });
  assert.equal(before.reason, "GRANT_NOT_YET_VALID");
  assert.equal(expired.reason, "GRANT_EXPIRED");
});

test("rejects malformed or inactive grant requests", () => {
  assert.equal(evaluatePrivilegedAccessGrant({
    principalId: "admin.alex", permission: "platform.backup.restore", tenantId: "tenant.north",
    grant: { ...grant, status: "REVOKED" }, stepUp, now: new Date("2026-12-21T05:00:00.000Z")
  }).reason, "INVALID_GRANT");
  assert.equal(evaluatePrivilegedAccessGrant({
    principalId: "admin.alex", permission: "platform.backup.restore", tenantId: "tenant.north",
    grant, stepUp, now: new Date("invalid")
  }).reason, "INVALID_REQUEST");
});
