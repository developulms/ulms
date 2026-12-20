const test = require("node:test");
const assert = require("node:assert/strict");
const { TenantLifecycleService } = require("../dist/tenancy/tenant-lifecycle.service");
const { ForbiddenException, ConflictException } = require("@nestjs/common");

process.env.OIDC_PLATFORM_ADMIN_ACR = "urn:ulms:platform-admin";
process.env.PLATFORM_ADMIN_STEP_UP_MAX_AGE_SECONDS = "300";

function harness({ grant = true, updatedAt = new Date("2026-12-20T10:00:00.000Z"), matchedCount = 1 } = {}) {
  const tenant = { _id: "tenant-1", slug: "north-campus", status: "active", updatedAt };
  const writes = [];
  const audits = [];
  const mongo = {
    withTransaction: async (callback) => callback({ id: "session" })
  };
  const tenants = {
    findBySlug: async (slug, session) => {
      assert.equal(slug, "north-campus");
      assert.ok(session);
      return { ...tenant };
    },
    compareAndSetLifecycle: async (input) => {
      writes.push(input);
      return { matchedCount, modifiedCount: matchedCount };
    }
  };
  const audit = {
    hasGrant: async (actorId, permission, now, session) => {
      assert.equal(actorId, "platform-operator-1");
      assert.equal(permission, "platform.tenant.manage");
      assert.ok(session);
      return grant;
    },
    appendAudit: async (event, session) => {
      assert.ok(session);
      audits.push(event);
    }
  };
  const principal = {
    subjectId: "platform-operator-1",
    authenticationContext: {
      acr: "urn:ulms:platform-admin",
      amr: ["pwd", "otp"],
      authTime: Math.floor(Date.now() / 1000)
    }
  };
  return { service: new TenantLifecycleService(mongo, tenants, audit), writes, audits, principal };
}

test("authorized tenant lifecycle transition updates registry and audit atomically", async () => {
  const expectedUpdatedAt = "2026-12-20T10:00:00.000Z";
  const h = harness();
  const result = await h.service.transition({
    principal: h.principal,
    requestId: "request-123",
    slug: "north-campus",
    action: "suspend",
    reason: "Security review approved",
    expectedUpdatedAt
  });
  assert.equal(result.previousStatus, "active");
  assert.equal(result.status, "suspended");
  assert.equal(h.writes.length, 1);
  assert.equal(h.writes[0].expectedUpdatedAt.toISOString(), expectedUpdatedAt);
  assert.equal(h.writes[0].status, "suspended");
  assert.equal(h.audits.length, 1);
  assert.equal(h.audits[0].outcome, "SUCCESS");
  assert.equal(h.audits[0].operation, "platform.tenant.lifecycle.suspend");
  assert.match(h.audits[0].integrityHash, /^[a-f0-9]{64}$/);
});

test("tenant lifecycle denies operators without the platform grant and records denial", async () => {
  const h = harness({ grant: false });
  await assert.rejects(() => h.service.transition({
    principal: h.principal, slug: "north-campus", action: "activate",
    expectedUpdatedAt: "2026-12-20T10:00:00.000Z"
  }), ForbiddenException);
  assert.equal(h.writes.length, 0);
  assert.equal(h.audits.length, 1);
  assert.equal(h.audits[0].outcome, "DENIED");
});

test("tenant lifecycle rejects stale registry timestamps before mutation", async () => {
  const h = harness({ updatedAt: new Date("2026-12-20T10:01:00.000Z") });
  await assert.rejects(() => h.service.transition({
    principal: h.principal, slug: "north-campus", action: "activate",
    expectedUpdatedAt: "2026-12-20T10:00:00.000Z"
  }), ConflictException);
  assert.equal(h.writes.length, 0);
  assert.equal(h.audits.length, 0);
});

test("tenant lifecycle rejects compare-and-set races without recording success", async () => {
  const h = harness({ matchedCount: 0 });
  await assert.rejects(() => h.service.transition({
    principal: h.principal, slug: "north-campus", action: "suspend", reason: "Concurrent update test",
    expectedUpdatedAt: "2026-12-20T10:00:00.000Z"
  }), ConflictException);
  assert.equal(h.writes.length, 1);
  assert.equal(h.audits.length, 0);
});

test("tenant lifecycle requires canonical concurrency timestamp and reason for suspension", async () => {
  const h = harness();
  await assert.rejects(() => h.service.transition({
    principal: h.principal, slug: "north-campus", action: "suspend",
    expectedUpdatedAt: "not-a-date"
  }), ConflictException);
  await assert.rejects(() => h.service.transition({
    principal: h.principal, slug: "north-campus", action: "suspend",
    expectedUpdatedAt: "2026-12-20T10:00:00.000Z"
  }));
  assert.equal(h.writes.length, 0);
});
