const test = require("node:test");
const assert = require("node:assert/strict");
const { PlatformMacAccessService } = require("../dist/platform-admin/platform-mac-access.service");

const principal = {
  subjectId: "platform-host-admin",
  tenantIds: [],
  authenticationContext: {
    acr: "urn:ulms:platform-admin:mfa",
    amr: ["pwd", "otp"],
    authTime: Math.floor(Date.now() / 1000)
  }
};

function setup({ grant = true, auditFails = false } = {}) {
  const calls = { grant: 0, audit: 0 };
  const repository = {
    hasGrant: async (actorId, permission) => {
      calls.grant += 1;
      assert.equal(actorId, "platform-host-admin");
      assert.equal(permission, "platform.hosting.manage");
      return grant;
    },
    appendAudit: async (event) => {
      calls.audit += 1;
      assert.equal(event.operation, "platform.hosting.access");
      assert.match(event.integrityHash, /^[a-f0-9]{64}$/);
      if (auditFails) throw new Error("audit unavailable");
    }
  };
  const mongo = { withTransaction: async callback => callback({ inTransaction: () => true }) };
  return { service: new PlatformMacAccessService(mongo, repository), calls };
}

function withPolicy(run) {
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

test("allows hosting access only with an active grant and recent signed MFA step-up", () => withPolicy(async () => {
  const { service, calls } = setup();
  assert.deepEqual(await service.authorizeHosting({ principal, requestId: "req-host-1" }), { authorized: true });
  assert.equal(calls.grant, 1);
  assert.equal(calls.audit, 1);
}));

test("denies missing grants and still persists an audited denial", () => withPolicy(async () => {
  const { service, calls } = setup({ grant: false });
  await assert.rejects(service.authorizeHosting({ principal }), error => error.status === 403);
  assert.equal(calls.grant, 1);
  assert.equal(calls.audit, 1);
}));

test("denies stale step-up before querying grants and audits the denial", () => withPolicy(async () => {
  const { service, calls } = setup();
  const stale = { ...principal, authenticationContext: { ...principal.authenticationContext, authTime: 1 } };
  await assert.rejects(service.authorizeHosting({ principal: stale }), error => error.status === 403);
  assert.equal(calls.grant, 0);
  assert.equal(calls.audit, 1);
}));

test("fails closed when audit persistence is unavailable", () => withPolicy(async () => {
  const { service, calls } = setup({ auditFails: true });
  await assert.rejects(service.authorizeHosting({ principal }), error => error.status === 503);
  assert.equal(calls.audit, 1);
}));
