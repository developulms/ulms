const test = require("node:test");
const assert = require("node:assert/strict");
const { PlatformAuditReadService } = require("../dist/platform-admin/platform-audit-read.service");

const principal = { subjectId: "audit-admin", authenticationContext: {
  acr: "urn:ulms:platform-admin:mfa", amr: ["pwd", "otp"], authTime: Math.floor(Date.now() / 1000)
} };

function setup({ grant = true, auditFails = false, record } = {}) {
  const calls = { grant: [], list: 0, audit: 0 };
  const repository = {
    hasGrant: async (_actor, permission) => { calls.grant.push(permission); return grant; },
    list: async input => { calls.list += 1; return [record ?? { _id: "record-1", eventId: "evt-1", occurredAt: input.to, actorType: "platform-admin", actorId: "seed-admin", action: "platform.admin_action", outcome: "SUCCESS", resourceType: "tenant", resourceId: "tenant-a", correlationId: "seed-correlation" }]; },
    appendAudit: async () => { calls.audit += 1; if (auditFails) throw new Error("audit unavailable"); }
  };
  const mongo = { withTransaction: async callback => callback({}) };
  return { service: new PlatformAuditReadService(mongo, repository), calls };
}

test("audit read requires the dedicated audit.read grant and records the access", async () => {
  const oldAcr = process.env.OIDC_PLATFORM_ADMIN_ACR;
  process.env.OIDC_PLATFORM_ADMIN_ACR = "urn:ulms:platform-admin:mfa";
  try {
    const { service, calls } = setup();
    const result = await service.list({ principal });
    assert.equal(result.items.length, 1);
    assert.deepEqual(calls.grant, ["audit.read"]);
    assert.equal(calls.audit, 1);
  } finally { if (oldAcr === undefined) delete process.env.OIDC_PLATFORM_ADMIN_ACR; else process.env.OIDC_PLATFORM_ADMIN_ACR = oldAcr; }
});

test("audit export requires a separate audit.export grant", async () => {
  const oldAcr = process.env.OIDC_PLATFORM_ADMIN_ACR;
  process.env.OIDC_PLATFORM_ADMIN_ACR = "urn:ulms:platform-admin:mfa";
  try {
    const { service, calls } = setup();
    await service.export({ principal });
    assert.deepEqual(calls.grant, ["audit.export"]);
  } finally { if (oldAcr === undefined) delete process.env.OIDC_PLATFORM_ADMIN_ACR; else process.env.OIDC_PLATFORM_ADMIN_ACR = oldAcr; }
});

test("denied audit access is audited and never reads records", async () => {
  const oldAcr = process.env.OIDC_PLATFORM_ADMIN_ACR;
  process.env.OIDC_PLATFORM_ADMIN_ACR = "urn:ulms:platform-admin:mfa";
  try {
    const { service, calls } = setup({ grant: false });
    await assert.rejects(service.list({ principal }), error => error.status === 403);
    assert.equal(calls.list, 0);
    assert.equal(calls.audit, 1);
  } finally { if (oldAcr === undefined) delete process.env.OIDC_PLATFORM_ADMIN_ACR; else process.env.OIDC_PLATFORM_ADMIN_ACR = oldAcr; }
});

test("audit service fails closed when evidence cannot be committed", async () => {
  const oldAcr = process.env.OIDC_PLATFORM_ADMIN_ACR;
  process.env.OIDC_PLATFORM_ADMIN_ACR = "urn:ulms:platform-admin:mfa";
  try {
    const { service } = setup({ auditFails: true });
    await assert.rejects(service.list({ principal }), error => error.status === 503);
  } finally { if (oldAcr === undefined) delete process.env.OIDC_PLATFORM_ADMIN_ACR; else process.env.OIDC_PLATFORM_ADMIN_ACR = oldAcr; }
});

test("audit date range and pagination are bounded", async () => {
  const { service, calls } = setup();
  await assert.rejects(service.list({ principal, from: "not-a-date" }), error => error.status === 403);
  await assert.rejects(service.list({ principal, limit: "101" }), error => error.status === 403);
  assert.equal(calls.list, 0);
});

test("rejects malformed opaque cursors before opening a database transaction", async () => {
  const { service, calls } = setup();
  await assert.rejects(service.list({ principal, afterEventId: "not-a-cursor" }), error => error.status === 403);
  assert.equal(calls.audit, 0);
  assert.equal(calls.list, 0);
});

test("audit trail exposes a valid integrity hash and detects tampered event content", async () => {
  const oldAcr = process.env.OIDC_PLATFORM_ADMIN_ACR;
  process.env.OIDC_PLATFORM_ADMIN_ACR = "urn:ulms:platform-admin:mfa";
  try {
    const { createHash } = require("node:crypto");
    const record = {
      _id: "integrity-record", schemaVersion: 1, eventId: "integrity-event",
      occurredAt: new Date("2026-12-20T10:00:00.000Z"), actorType: "platform-admin",
      action: "platform.admin_action", outcome: "SUCCESS", actorId: "seed-admin",
      resourceType: "tenant", resourceId: "tenant-a", correlationId: "correlation-1",
      operation: "audit.read", targetType: "platform", targetId: "platform-audit-events"
    };
    const canonical = JSON.stringify({
      _id: record._id, schemaVersion: record.schemaVersion, eventId: record.eventId,
      occurredAt: record.occurredAt.toISOString(), actorType: record.actorType,
      action: record.action, outcome: record.outcome, actorId: record.actorId,
      resourceType: record.resourceType, resourceId: record.resourceId,
      correlationId: record.correlationId, operation: record.operation,
      targetType: record.targetType, targetId: record.targetId
    });
    const integrityHash = createHash("sha256").update(canonical, "utf8").digest("hex");
    const valid = setup({ record: { ...record, integrityHash } });
    const validResult = await valid.service.list({ principal });
    assert.equal(validResult.items[0].integrityVerified, true);
    const tampered = setup({ record: { ...record, outcome: "DENIED", integrityHash } });
    const tamperedResult = await tampered.service.list({ principal });
    assert.equal(tamperedResult.items[0].integrityVerified, false);
  } finally { if (oldAcr === undefined) delete process.env.OIDC_PLATFORM_ADMIN_ACR; else process.env.OIDC_PLATFORM_ADMIN_ACR = oldAcr; }
});
