const test = require("node:test");
const assert = require("node:assert/strict");
const { UnauthorizedException, ForbiddenException } = require("@nestjs/common");
const { SystemWorkerContextService } = require("../dist/system-workers/system-worker-context.service");
const { SystemWorkerAuditService } = require("../dist/system-workers/system-worker-audit.service");
const { UnconfiguredSystemWorkerCredentialVerifier } = require("../dist/system-workers/unconfigured-system-worker-verifier");

function validIdentity(overrides = {}) {
  const now = Date.now();
  return {
    workerId: "outbox-dispatcher-1",
    audience: "ulms-system-worker",
    correlationId: "run-2026-001",
    issuedAt: now,
    expiresAt: now + 60_000,
    permissions: ["outbox.dispatch", "audit.write"],
    ...overrides
  };
}

function contextFor(resolve) {
  return new SystemWorkerContextService({ verify: resolve });
}

test("unconfigured system-worker verifier rejects every credential", async () => {
  const context = new SystemWorkerContextService(new UnconfiguredSystemWorkerCredentialVerifier());
  await assert.rejects(
    context.runVerified("opaque-token", () => "must-not-run"),
    UnauthorizedException
  );
  assert.equal(context.current(), undefined);
});

test("system-worker identity is validated, copied and deeply frozen", async () => {
  const source = validIdentity();
  const context = contextFor(async () => source);
  await context.runVerified("signed-token", async (identity) => {
    assert.equal(identity.workerId, source.workerId);
    assert.equal(Object.isFrozen(identity), true);
    assert.equal(Object.isFrozen(identity.permissions), true);
    source.permissions[0] = "platform.admin";
    assert.deepEqual(context.require().permissions, ["outbox.dispatch", "audit.write"]);
    await Promise.resolve();
    context.assertPermission("outbox.dispatch");
  });
  assert.equal(context.current(), undefined);
});

test("system-worker context rejects invalid credentials, expired identities and invalid permission lists", async () => {
  const invalidIdentities = [
    null,
    { ...validIdentity(), audience: "ulms-api" },
    { ...validIdentity(), expiresAt: Date.now() - 1 },
    { ...validIdentity(), expiresAt: Date.now() + 60 * 60 * 1000 },
    { ...validIdentity(), permissions: ["audit.write", "audit.write"] },
    { ...validIdentity(), permissions: [" audit.write"] },
    { ...validIdentity(), permissions: new Array(1) },
    { ...validIdentity(), permissions: Object.assign(["audit.write"], { extra: true }) }
  ];
  for (const identity of invalidIdentities) {
    await assert.rejects(contextFor(async () => identity).runVerified("signed-token", () => undefined), UnauthorizedException);
  }
  await assert.rejects(contextFor(async () => validIdentity()).runVerified(" ", () => undefined), UnauthorizedException);
});

test("system-worker context rejects accessor-backed identity fields without invoking getters", async () => {
  let invoked = false;
  const identity = validIdentity();
  Object.defineProperty(identity, "workerId", {
    enumerable: true,
    get() { invoked = true; return "outbox-dispatcher-1"; }
  });
  await assert.rejects(contextFor(async () => identity).runVerified("signed-token", () => undefined), UnauthorizedException);
  assert.equal(invoked, false);
});

test("system-worker permission checks fail closed outside context and without grants", async () => {
  const context = contextFor(async () => validIdentity({ permissions: ["outbox.dispatch"] }));
  assert.throws(() => context.require(), ForbiddenException);
  await context.runVerified("signed-token", () => {
    assert.throws(() => context.assertPermission("audit.write"), ForbiddenException);
  });
});

test("system-worker audit writer appends a correlated immutable audit record", async () => {
  let inserted;
  const mongo = {
    db: {
      collection: (name) => {
        assert.equal(name, "platform_audit_events");
        return { insertOne: async (record) => { inserted = record; } };
      }
    }
  };
  const context = contextFor(async () => validIdentity());
  const audit = new SystemWorkerAuditService(mongo, context);
  await context.runVerified("signed-token", async () => {
    const id = await audit.append("outbox.dispatch", "outbox-event", "event-123", "succeeded");
    assert.equal(id, inserted._id);
  });
  assert.equal(inserted.actorType, "system-worker");
  assert.equal(inserted.actorId, "outbox-dispatcher-1");
  assert.equal(inserted.action, "outbox.dispatch");
  assert.equal(inserted.resourceType, "outbox-event");
  assert.equal(inserted.resourceId, "event-123");
  assert.equal(inserted.outcome, "succeeded");
  assert.equal(inserted.correlationId, "run-2026-001");
  assert.equal(inserted.occurredAt instanceof Date, true);
  assert.equal(Object.isFrozen(inserted), true);
});

test("system-worker audit writer requires audit.write permission", async () => {
  const mongo = { db: { collection: () => ({ insertOne: async () => { throw new Error("must not write"); } }) } };
  const context = contextFor(async () => validIdentity({ permissions: ["outbox.dispatch"] }));
  const audit = new SystemWorkerAuditService(mongo, context);
  await context.runVerified("signed-token", async () => {
    await assert.rejects(audit.append("outbox.dispatch", "outbox-event", "event-123", "started"), ForbiddenException);
  });
});

test("system-worker audit writer rejects malformed event fields", async () => {
  const mongo = { db: { collection: () => ({ insertOne: async () => { throw new Error("must not write"); } }) } };
  const context = contextFor(async () => validIdentity());
  const audit = new SystemWorkerAuditService(mongo, context);
  await context.runVerified("signed-token", async () => {
    await assert.rejects(audit.append(" ", "outbox-event", "event-123", "started"), ForbiddenException);
  });
});

test("system-worker context revalidates credential expiry during a long-running batch", async () => {
  const identity = validIdentity({ expiresAt: Date.now() + 40 });
  const context = contextFor(async () => identity);
  await context.runVerified("signed-token", async () => {
    context.assertPermission("outbox.dispatch");
    await new Promise(resolve => setTimeout(resolve, 60));
    assert.throws(() => context.require(), UnauthorizedException);
    assert.throws(() => context.assertPermission("audit.write"), UnauthorizedException);
  });
});


test("system-worker audit writer records explicit cancellation outcomes", async () => {
  let inserted;
  const mongo = {
    db: {
      collection: () => ({
        insertOne: async record => { inserted = record; }
      })
    }
  };
  const context = contextFor(async () => validIdentity());
  const audit = new SystemWorkerAuditService(mongo, context);
  await context.runVerified("signed-token", async () => {
    await audit.append("agent.execute", "agent_conversation", "conversation-123", "cancelled");
  });
  assert.equal(inserted.outcome, "cancelled");
});
