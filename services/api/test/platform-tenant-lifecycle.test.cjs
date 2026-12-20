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


test("tenant provisioning writes the tenant and integrity-hashed audit event in one transaction", async () => {
  const { PlatformTenantLifecycleService } = require("../dist/platform-admin/platform-tenant-lifecycle.service");
  const previousAcr = process.env.OIDC_PLATFORM_ADMIN_ACR;
  process.env.OIDC_PLATFORM_ADMIN_ACR = "urn:ulms:platform-admin:mfa";
  const inserted = [];
  const events = [];
  const mongo = {
    withTransaction: async (operation) => operation({ transaction: true }),
    db: { collection: (name) => {
      assert.equal(name, "tenant_registry");
      return { insertOne: async (document, options) => {
        inserted.push({ document, options });
        return { acknowledged: true };
      } };
    } }
  };
  const audit = {
    hasGrant: async (actorId, permission, now, session) => {
      assert.equal(actorId, "platform-admin-1");
      assert.equal(permission, "tenant.lifecycle.manage");
      assert.equal(session.transaction, true);
      return true;
    },
    appendAudit: async (event, session) => {
      assert.equal(session.transaction, true);
      events.push(event);
    }
  };
  const service = new PlatformTenantLifecycleService(mongo, audit);
  const principal = {
    subjectId: "platform-admin-1",
    tenantIds: [],
    authenticationContext: {
      acr: "urn:ulms:platform-admin:mfa",
      amr: ["pwd", "otp"],
      authTime: Math.floor(Date.now() / 1000)
    }
  };
  try {
    const result = await service.provision({
      principal,
      requestId: "request-tenant-provision-1",
      slug: "north-campus",
      name: "North Campus University",
      reason: "Approved institutional onboarding"
    });
    assert.equal(result.tenantId, "north-campus");
    assert.equal(result.status, "provisioning");
    assert.equal(inserted.length, 1);
    assert.equal(inserted[0].document.status, "provisioning");
    assert.equal(events.length, 1);
    assert.equal(events[0].outcome, "SUCCESS");
    assert.equal(events[0].operation, "tenant.provision");
    assert.match(events[0].integrityHash, /^[a-f0-9]{64}$/);
  } finally {
    if (previousAcr === undefined) delete process.env.OIDC_PLATFORM_ADMIN_ACR;
    else process.env.OIDC_PLATFORM_ADMIN_ACR = previousAcr;
  }
});

test("tenant lifecycle transition uses compare-and-set and appends its audit event transactionally", async () => {
  const { PlatformTenantLifecycleService } = require("../dist/platform-admin/platform-tenant-lifecycle.service");
  const previousAcr = process.env.OIDC_PLATFORM_ADMIN_ACR;
  process.env.OIDC_PLATFORM_ADMIN_ACR = "urn:ulms:platform-admin:mfa";
  const updatedAt = new Date(Date.now() - 10_000);
  const writes = [];
  const events = [];
  const mongo = {
    withTransaction: async (operation) => operation({ transaction: true }),
    db: { collection: (name) => {
      assert.equal(name, "tenant_registry");
      return {
        findOne: async (filter, options) => {
          assert.deepEqual(filter, { slug: "north-campus" });
          assert.equal(options.session.transaction, true);
          return { slug: "north-campus", name: "North Campus University", status: "active", createdAt: updatedAt, updatedAt };
        },
        updateOne: async (filter, update, options) => {
          writes.push({ filter, update, options });
          return { matchedCount: 1 };
        }
      };
    } }
  };
  const audit = {
    hasGrant: async () => true,
    appendAudit: async (event, session) => {
      assert.equal(session.transaction, true);
      events.push(event);
    }
  };
  const service = new PlatformTenantLifecycleService(mongo, audit);
  const principal = {
    subjectId: "platform-admin-1",
    tenantIds: [],
    authenticationContext: {
      acr: "urn:ulms:platform-admin:mfa",
      amr: ["pwd", "otp"],
      authTime: Math.floor(Date.now() / 1000)
    }
  };
  try {
    const result = await service.transition({
      principal,
      tenantId: "north-campus",
      targetStatus: "suspended",
      expectedUpdatedAt: updatedAt.toISOString(),
      reason: "Institutional suspension approved"
    });
    assert.equal(result.status, "suspended");
    assert.equal(writes.length, 1);
    assert.deepEqual(writes[0].filter, { slug: "north-campus", status: "active", updatedAt });
    assert.equal(writes[0].update.$set.status, "suspended");
    assert.equal(events.length, 1);
    assert.equal(events[0].operation, "tenant.lifecycle.transition");
    assert.equal(events[0].reasonCode, "TENANT_LIFECYCLE_CHANGE");
    assert.match(events[0].integrityHash, /^[a-f0-9]{64}$/);
  } finally {
    if (previousAcr === undefined) delete process.env.OIDC_PLATFORM_ADMIN_ACR;
    else process.env.OIDC_PLATFORM_ADMIN_ACR = previousAcr;
  }
});

test("tenant lifecycle rejects stale compare-and-set updates without writing success audit", async () => {
  const { PlatformTenantLifecycleService } = require("../dist/platform-admin/platform-tenant-lifecycle.service");
  const { ConflictException } = require("@nestjs/common");
  const previousAcr = process.env.OIDC_PLATFORM_ADMIN_ACR;
  process.env.OIDC_PLATFORM_ADMIN_ACR = "urn:ulms:platform-admin:mfa";
  const updatedAt = new Date(Date.now() - 10_000);
  const mongo = {
    withTransaction: async (operation) => operation({}),
    db: { collection: () => ({
      findOne: async () => ({ slug: "north-campus", name: "North Campus University", status: "active", createdAt: updatedAt, updatedAt }),
      updateOne: async () => ({ matchedCount: 0 })
    }) }
  };
  const audit = { hasGrant: async () => true, appendAudit: async () => undefined };
  const service = new PlatformTenantLifecycleService(mongo, audit);
  const principal = {
    subjectId: "platform-admin-1",
    tenantIds: [],
    authenticationContext: {
      acr: "urn:ulms:platform-admin:mfa",
      amr: ["pwd", "otp"],
      authTime: Math.floor(Date.now() / 1000)
    }
  };
  try {
    await assert.rejects(service.transition({
      principal,
      tenantId: "north-campus",
      targetStatus: "suspended",
      expectedUpdatedAt: updatedAt.toISOString(),
      reason: "Institutional suspension approved"
    }), ConflictException);
  } finally {
    if (previousAcr === undefined) delete process.env.OIDC_PLATFORM_ADMIN_ACR;
    else process.env.OIDC_PLATFORM_ADMIN_ACR = previousAcr;
  }
});
