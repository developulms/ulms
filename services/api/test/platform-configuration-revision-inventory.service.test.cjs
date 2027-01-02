const test = require("node:test");
const assert = require("node:assert/strict");
const { PlatformConfigurationRevisionInventoryService } = require("../dist/platform-admin/platform-configuration-revision-inventory.service");

const principal = {
  subjectId: "platform-admin-1",
  tenantIds: ["tenant-a"],
  authenticationContext: {
    acr: "urn:ulms:platform-admin:mfa",
    amr: ["pwd", "otp"],
    authTime: Math.floor(Date.now() / 1000)
  }
};

function setup({ grant = true, auditFails = false } = {}) {
  const calls = { grant: 0, list: 0, audit: 0, listInput: null };
  const session = { inTransaction: () => true };
  const mongo = { withTransaction: async callback => callback(session) };
  const revisions = {
    list: async input => {
      calls.list += 1;
      calls.listInput = input;
      return [{
        _id: "revision-1", configKey: "ai.provider.default", revision: 3,
        isCurrent: true, createdBy: "platform-admin-1",
        changeReason: "Approved provider update", createdAt: new Date("2027-01-02T00:00:00.000Z")
      }];
    }
  };
  const audit = {
    hasGrant: async (actorId, permission, now, suppliedSession) => {
      calls.grant += 1;
      assert.equal(actorId, "platform-admin-1");
      assert.equal(permission, "platform.configuration.manage");
      assert.equal(suppliedSession, session);
      return grant;
    },
    appendAudit: async (_payload, suppliedSession) => {
      calls.audit += 1;
      assert.equal(suppliedSession, session);
      if (auditFails) throw new Error("audit unavailable");
    }
  };
  return { service: new PlatformConfigurationRevisionInventoryService(revisions, audit, mongo), calls, session };
}

function withStepUp(run) {
  const previousAcr = process.env.OIDC_PLATFORM_ADMIN_ACR;
  const previousAge = process.env.PLATFORM_ADMIN_STEP_UP_MAX_AGE_SECONDS;
  process.env.OIDC_PLATFORM_ADMIN_ACR = "urn:ulms:platform-admin:mfa";
  process.env.PLATFORM_ADMIN_STEP_UP_MAX_AGE_SECONDS = "300";
  return Promise.resolve().then(run).finally(() => {
    if (previousAcr === undefined) delete process.env.OIDC_PLATFORM_ADMIN_ACR;
    else process.env.OIDC_PLATFORM_ADMIN_ACR = previousAcr;
    if (previousAge === undefined) delete process.env.PLATFORM_ADMIN_STEP_UP_MAX_AGE_SECONDS;
    else process.env.PLATFORM_ADMIN_STEP_UP_MAX_AGE_SECONDS = previousAge;
  });
}

test("returns bounded platform configuration revision metadata after grant and MFA step-up", () => withStepUp(async () => {
  const { service, calls, session } = setup();
  const result = await service.list({ principal, configKey: "ai.provider.default", limit: "25", offset: "0" });
  assert.equal(result.items.length, 1);
  assert.equal(result.items[0].revisionId, "revision-1");
  assert.equal(result.items[0].revision, 3);
  assert.equal(result.limit, 25);
  assert.equal(calls.grant, 1);
  assert.equal(calls.list, 1);
  assert.equal(calls.audit, 1);
  assert.equal(calls.listInput.configKey, "ai.provider.default");
  assert.equal(calls.listInput.session, session);
}));

test("denies identities without the platform configuration grant before reading revisions", () => withStepUp(async () => {
  const { service, calls } = setup({ grant: false });
  await assert.rejects(service.list({ principal }), error => error.status === 403);
  assert.equal(calls.grant, 1);
  assert.equal(calls.list, 0);
  assert.equal(calls.audit, 1);
}));

test("denies stale step-up claims and records the denial without reading revisions", () => withStepUp(async () => {
  const { service, calls } = setup();
  const stale = { ...principal, authenticationContext: { ...principal.authenticationContext, authTime: 1 } };
  await assert.rejects(service.list({ principal: stale }), error => error.status === 403);
  assert.equal(calls.grant, 0);
  assert.equal(calls.list, 0);
  assert.equal(calls.audit, 1);
}));

test("fails closed when audit evidence cannot be persisted", () => withStepUp(async () => {
  const { service } = setup({ auditFails: true });
  await assert.rejects(service.list({ principal }), error => error.status === 503);
}));

test("rejects malformed configuration keys and pagination before authorization", async () => {
  const { service, calls } = setup();
  await assert.rejects(service.list({ principal, configKey: "../secret" }), error => error.status === 403);
  await assert.rejects(service.list({ principal, limit: "-1" }), error => error.status === 403);
  assert.equal(calls.grant, 0);
  assert.equal(calls.list, 0);
}));
