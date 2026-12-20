const test = require("node:test");
const assert = require("node:assert/strict");
const {
  normalizePlatformConfigurationInput,
  PlatformConfigurationRegistryService
} = require("../dist/platform-admin/platform-configuration-registry.service");

test("platform configuration accepts scoped versioned JSON without secret material", () => {
  assert.deepEqual(normalizePlatformConfigurationInput({
    scope: "tenant",
    tenantId: "north-campus",
    key: "academic.default-timezone",
    value: { timezone: "Europe/Amsterdam", calendar: { weekStartsOn: 1 } },
    reason: "Approved regional configuration"
  }), {
    scope: "tenant",
    tenantId: "north-campus",
    key: "academic.default-timezone",
    value: { timezone: "Europe/Amsterdam", calendar: { weekStartsOn: 1 } },
    reason: "Approved regional configuration"
  });
  const managedReference = normalizePlatformConfigurationInput({
    scope: "platform", tenantId: null, key: "platform.integrations",
    value: { apiKeyRef: "vault://ulms/platform/api-key", clientSecretRef: "vault://ulms/platform/client-secret" },
    reason: "Approved managed secret references"
  });
  assert.equal(managedReference.value.apiKeyRef, "vault://ulms/platform/api-key");
});

test("platform configuration rejects invalid scopes, tenant binding and secret values", () => {
  const valid = {
    scope: "platform", tenantId: null, key: "platform.branding",
    value: { displayName: "ULMS" }, reason: "Approved platform setting"
  };
  for (const patch of [
    { scope: "global" },
    { scope: "tenant", tenantId: null },
    { scope: "platform", tenantId: "north-campus" },
    { key: "Platform.Bad Key" },
    { value: { apiKey: "plaintext" } },
    { value: { accessToken: "plaintext" } },
    { value: { refresh_token: "plaintext" } },
    { value: { apiKeyRef: "plaintext" } },
    { value: { nested: { client_secret: "plaintext" } } },
    { value: { "$set": { displayName: "unsafe" } } },
    { value: { "nested.path": "unsafe" } },
    { value: JSON.parse('{"__proto__":{"polluted":true}}') },
    { value: { secretRef: "vault://ulms/platform/key" }, reason: "short" }
  ]) {
    assert.throws(() => normalizePlatformConfigurationInput({ ...valid, ...patch }));
  }
});

test("platform configuration rejects accessors, cycles, non-finite numbers and oversized payloads", () => {
  const valid = {
    scope: "platform", tenantId: null, key: "platform.branding",
    value: { displayName: "ULMS" }, reason: "Approved platform setting"
  };
  const accessor = {};
  Object.defineProperty(accessor, "name", { enumerable: true, get() { throw new Error("must not execute"); } });
  assert.throws(() => normalizePlatformConfigurationInput({ ...valid, value: accessor }));
  const cycle = {};
  cycle.self = cycle;
  assert.throws(() => normalizePlatformConfigurationInput({ ...valid, value: cycle }));
  assert.throws(() => normalizePlatformConfigurationInput({ ...valid, value: { amount: Infinity } }));
  assert.throws(() => normalizePlatformConfigurationInput({ ...valid, value: { payload: "x".repeat(17_000) } }));
});

test("publishing advances immutable versions and writes audit evidence in the same transaction", async () => {
  const previousAcr = process.env.OIDC_PLATFORM_ADMIN_ACR;
  process.env.OIDC_PLATFORM_ADMIN_ACR = "urn:ulms:platform-admin:mfa";
  const operations = [];
  const auditEvents = [];
  const session = { transaction: true };
  const mongo = {
    withTransaction: async (operation) => operation(session),
    db: { collection: (name) => {
      assert.equal(name, "platform_configuration_versions");
      return {
        find: (filter, options) => {
          assert.deepEqual(filter, { scope: "platform", tenantId: null, key: "platform.branding" });
          assert.equal(options.session, session);
          return { sort: () => ({ limit: () => ({ next: async () => ({ version: 3 }) }) }) };
        },
        updateMany: async (filter, update, options) => {
          operations.push({ type: "retire", filter, update, options });
          return { modifiedCount: 1 };
        },
        insertOne: async (document, options) => {
          operations.push({ type: "insert", document, options });
          return { acknowledged: true };
        }
      };
    } }
  };
  const audit = {
    hasGrant: async (actorId, permission, now, actualSession) => {
      assert.equal(actorId, "platform-admin-1");
      assert.equal(permission, "platform.configuration.manage");
      assert.equal(actualSession, session);
      return true;
    },
    appendAudit: async (event, actualSession) => {
      assert.equal(actualSession, session);
      auditEvents.push(event);
    }
  };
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
    const service = new PlatformConfigurationRegistryService(mongo, audit);
    const result = await service.publish({
      principal, requestId: "config-request-1", scope: "platform", tenantId: null,
      key: "platform.branding", value: { displayName: "ULMS" },
      reason: "Approved platform branding"
    });
    assert.equal(result.version, 4);
    assert.equal(operations[0].type, "retire");
    assert.equal(operations[0].update.$set.isCurrent, false);
    assert.equal(operations[1].type, "insert");
    assert.equal(operations[1].document.version, 4);
    assert.equal(operations[1].document.isCurrent, true);
    assert.equal(auditEvents.length, 1);
    assert.equal(auditEvents[0].outcome, "SUCCESS");
    assert.match(auditEvents[0].integrityHash, /^[a-f0-9]{64}$/);
  } finally {
    if (previousAcr === undefined) delete process.env.OIDC_PLATFORM_ADMIN_ACR;
    else process.env.OIDC_PLATFORM_ADMIN_ACR = previousAcr;
  }
});

test("denied publishing commits a denial audit event and writes no configuration version", async () => {
  const previousAcr = process.env.OIDC_PLATFORM_ADMIN_ACR;
  process.env.OIDC_PLATFORM_ADMIN_ACR = "urn:ulms:platform-admin:mfa";
  const auditEvents = [];
  let writes = 0;
  const mongo = {
    withTransaction: async (operation) => operation({ transaction: true }),
    db: { collection: () => ({
      find: () => { writes += 1; throw new Error("must not read configuration"); },
      updateMany: async () => { writes += 1; },
      insertOne: async () => { writes += 1; }
    }) }
  };
  const audit = {
    hasGrant: async () => false,
    appendAudit: async (event) => auditEvents.push(event)
  };
  const { ForbiddenException } = require("@nestjs/common");
  const principal = {
    subjectId: "platform-admin-1", tenantIds: [],
    authenticationContext: { acr: "urn:ulms:platform-admin:mfa", amr: ["pwd", "otp"], authTime: Math.floor(Date.now() / 1000) }
  };
  try {
    const service = new PlatformConfigurationRegistryService(mongo, audit);
    await assert.rejects(() => service.publish({
      principal, scope: "platform", tenantId: null, key: "platform.branding",
      value: { displayName: "ULMS" }, reason: "Approved platform branding"
    }), ForbiddenException);
    assert.equal(writes, 0);
    assert.equal(auditEvents.length, 1);
    assert.equal(auditEvents[0].outcome, "DENIED");
    assert.match(auditEvents[0].integrityHash, /^[a-f0-9]{64}$/);
  } finally {
    if (previousAcr === undefined) delete process.env.OIDC_PLATFORM_ADMIN_ACR;
    else process.env.OIDC_PLATFORM_ADMIN_ACR = previousAcr;
  }
});

test("current configuration reads require a grant and append read audit evidence", async () => {
  const auditEvents = [];
  const session = { transaction: true };
  const mongo = {
    withTransaction: async (operation) => operation(session),
    db: { collection: (name) => {
      assert.equal(name, "platform_configuration_versions");
      return { findOne: async (filter, options) => {
        assert.deepEqual(filter, { scope: "tenant", tenantId: "north-campus", key: "academic.default-timezone", isCurrent: true });
        assert.equal(options.session, session);
        return {
          scope: "tenant", tenantId: "north-campus", key: "academic.default-timezone",
          version: 2, value: { timezone: "Europe/Amsterdam" }, createdAt: new Date("2026-12-20T10:00:00.000Z")
        };
      } };
    } }
  };
  const audit = {
    hasGrant: async (actorId, permission, now, actualSession) => {
      assert.equal(actorId, "platform-admin-1");
      assert.equal(permission, "platform.configuration.read");
      assert.equal(actualSession, session);
      return true;
    },
    appendAudit: async (event, actualSession) => {
      assert.equal(actualSession, session);
      auditEvents.push(event);
    }
  };
  const service = new PlatformConfigurationRegistryService(mongo, audit);
  const result = await service.readCurrent({
    principal: { subjectId: "platform-admin-1", tenantIds: [] },
    scope: "tenant", tenantId: "north-campus", key: "academic.default-timezone"
  });
  assert.equal(result.version, 2);
  assert.equal(result.value.timezone, "Europe/Amsterdam");
  assert.equal(auditEvents.length, 1);
  assert.equal(auditEvents[0].operation, "platform.configuration.read");
  assert.match(auditEvents[0].integrityHash, /^[a-f0-9]{64}$/);
});

test("current configuration reads reject platform scope with a tenant binding", async () => {
  const service = new PlatformConfigurationRegistryService({}, {});
  await assert.rejects(() => service.readCurrent({
    principal: { subjectId: "platform-admin-1", tenantIds: [] },
    scope: "platform", tenantId: "north-campus", key: "platform.branding"
  }));
});
