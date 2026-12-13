const test = require("node:test");
const assert = require("node:assert/strict");
const { PlatformAdminGrantInventoryService } = require("../dist/platform-admin/platform-admin-grant-inventory.service");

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
  const calls = { grant: 0, list: 0, audit: 0 };
  const repository = {
    hasActiveGrant: async () => { calls.grant += 1; return grant; },
    list: async () => { calls.list += 1; return [{ actorId: "admin-2", permission: "audit.read" }]; },
    appendAudit: async () => { calls.audit += 1; if (auditFails) throw new Error("audit unavailable"); }
  };
  const mongo = { withTransaction: async callback => callback({ inTransaction: () => true }) };
  const service = new PlatformAdminGrantInventoryService(mongo, repository);
  return { service, calls };
}

test("returns a bounded grant inventory only after active grant and signed step-up checks", async () => {
  const previousAcr = process.env.OIDC_PLATFORM_ADMIN_ACR;
  const previousAge = process.env.PLATFORM_ADMIN_STEP_UP_MAX_AGE_SECONDS;
  process.env.OIDC_PLATFORM_ADMIN_ACR = "urn:ulms:platform-admin:mfa";
  process.env.PLATFORM_ADMIN_STEP_UP_MAX_AGE_SECONDS = "300";
  try {
    const { service, calls } = setup();
    const result = await service.list({ principal, limit: "25", offset: "0" });
    assert.equal(result.items.length, 1);
    assert.equal(result.limit, 25);
    assert.equal(calls.grant, 1);
    assert.equal(calls.list, 1);
    assert.equal(calls.audit, 1);
  } finally {
    if (previousAcr === undefined) delete process.env.OIDC_PLATFORM_ADMIN_ACR;
    else process.env.OIDC_PLATFORM_ADMIN_ACR = previousAcr;
    if (previousAge === undefined) delete process.env.PLATFORM_ADMIN_STEP_UP_MAX_AGE_SECONDS;
    else process.env.PLATFORM_ADMIN_STEP_UP_MAX_AGE_SECONDS = previousAge;
  }
});

test("denies identities without a current platform grant and never reads inventory", async () => {
  const previousAcr = process.env.OIDC_PLATFORM_ADMIN_ACR;
  process.env.OIDC_PLATFORM_ADMIN_ACR = "urn:ulms:platform-admin:mfa";
  try {
    const { service, calls } = setup({ grant: false });
    await assert.rejects(
      service.list({ principal }),
      error => error.status === 403
    );
    assert.equal(calls.list, 0);
    assert.equal(calls.audit, 1);
  } finally {
    if (previousAcr === undefined) delete process.env.OIDC_PLATFORM_ADMIN_ACR;
    else process.env.OIDC_PLATFORM_ADMIN_ACR = previousAcr;
  }
});

test("denies expired step-up claims and records the denial without reading inventory", async () => {
  const previousAcr = process.env.OIDC_PLATFORM_ADMIN_ACR;
  process.env.OIDC_PLATFORM_ADMIN_ACR = "urn:ulms:platform-admin:mfa";
  try {
    const { service, calls } = setup();
    const stale = { ...principal, authenticationContext: { ...principal.authenticationContext, authTime: 1 } };
    await assert.rejects(service.list({ principal: stale }), error => error.status === 403);
    assert.equal(calls.grant, 0);
    assert.equal(calls.list, 0);
    assert.equal(calls.audit, 1);
  } finally {
    if (previousAcr === undefined) delete process.env.OIDC_PLATFORM_ADMIN_ACR;
    else process.env.OIDC_PLATFORM_ADMIN_ACR = previousAcr;
  }
});

test("fails closed when audit evidence cannot be persisted", async () => {
  const previousAcr = process.env.OIDC_PLATFORM_ADMIN_ACR;
  process.env.OIDC_PLATFORM_ADMIN_ACR = "urn:ulms:platform-admin:mfa";
  try {
    const { service } = setup({ auditFails: true });
    await assert.rejects(
      service.list({ principal }),
      error => error.status === 503
    );
  } finally {
    if (previousAcr === undefined) delete process.env.OIDC_PLATFORM_ADMIN_ACR;
    else process.env.OIDC_PLATFORM_ADMIN_ACR = previousAcr;
  }
});

test("rejects malformed pagination before reading grants", async () => {
  const { service, calls } = setup();
  await assert.rejects(service.list({ principal, limit: "-1" }), error => error.status === 403);
  assert.equal(calls.grant, 0);
});
