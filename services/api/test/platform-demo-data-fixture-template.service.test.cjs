const test = require("node:test");
const assert = require("node:assert/strict");
const { PlatformDemoDataFixtureTemplateService } = require("../dist/platform-admin/platform-demo-data-fixture-template.service");

const principal = {
  subjectId: "platform-admin-template-test",
  authenticationContext: {
    acr: "urn:ulms:platform-admin:mfa",
    amr: ["pwd", "otp"],
    authTime: Math.floor(Date.now() / 1000)
  }
};

function setup({ grant = true, auditFails = false } = {}) {
  const calls = { grant: 0, audit: 0, writes: 0 };
  const audit = {
    hasGrant: async (_actorId, permission) => {
      assert.equal(permission, "platform.demo_data.manage");
      calls.grant += 1;
      return grant;
    },
    appendAudit: async (event) => {
      calls.audit += 1;
      assert.equal(event.operation, "platform.demo_data.template.read");
      assert.match(event.integrityHash, /^[a-f0-9]{64}$/);
      if (auditFails) throw new Error("audit unavailable");
    }
  };
  const mongo = {
    withTransaction: async callback => callback({}),
    db: { collection: () => ({ insertOne: async () => { calls.writes += 1; } }) }
  };
  return { service: new PlatformDemoDataFixtureTemplateService(mongo, audit), calls };
}

test("returns only synthetic TEST template data after signed MFA and active grant", async () => {
  const previousAcr = process.env.OIDC_PLATFORM_ADMIN_ACR;
  const previousAge = process.env.PLATFORM_ADMIN_STEP_UP_MAX_AGE_SECONDS;
  process.env.OIDC_PLATFORM_ADMIN_ACR = "urn:ulms:platform-admin:mfa";
  process.env.PLATFORM_ADMIN_STEP_UP_MAX_AGE_SECONDS = "300";
  try {
    const { service, calls } = setup();
    const result = await service.getStandard({ principal, requestId: "fixture-template-test" });
    assert.equal(result.environment, "TEST");
    assert.equal(result.records.length, 4);
    assert.ok(result.records.every(record => record.demoOnly === true));
    assert.ok(result.records.every(record => record.fixtureId.startsWith("demo-")));
    assert.ok(result.records.every(record => Object.values(record.attributes).every(value =>
      typeof value === "string" || typeof value === "number" || typeof value === "boolean"
    )));
    assert.equal(calls.grant, 1);
    assert.equal(calls.audit, 1);
    assert.equal(calls.writes, 0);
  } finally {
    if (previousAcr === undefined) delete process.env.OIDC_PLATFORM_ADMIN_ACR;
    else process.env.OIDC_PLATFORM_ADMIN_ACR = previousAcr;
    if (previousAge === undefined) delete process.env.PLATFORM_ADMIN_STEP_UP_MAX_AGE_SECONDS;
    else process.env.PLATFORM_ADMIN_STEP_UP_MAX_AGE_SECONDS = previousAge;
  }
});

test("denies without the demo-data management grant and audits the denial", async () => {
  const previousAcr = process.env.OIDC_PLATFORM_ADMIN_ACR;
  process.env.OIDC_PLATFORM_ADMIN_ACR = "urn:ulms:platform-admin:mfa";
  try {
    const { service, calls } = setup({ grant: false });
    await assert.rejects(service.getStandard({ principal }), error => error.status === 403);
    assert.equal(calls.grant, 1);
    assert.equal(calls.audit, 1);
    assert.equal(calls.writes, 0);
  } finally {
    if (previousAcr === undefined) delete process.env.OIDC_PLATFORM_ADMIN_ACR;
    else process.env.OIDC_PLATFORM_ADMIN_ACR = previousAcr;
  }
});

test("fails closed if the audit event cannot be committed", async () => {
  const previousAcr = process.env.OIDC_PLATFORM_ADMIN_ACR;
  process.env.OIDC_PLATFORM_ADMIN_ACR = "urn:ulms:platform-admin:mfa";
  try {
    const { service } = setup({ auditFails: true });
    await assert.rejects(service.getStandard({ principal }), error => error.status === 503);
  } finally {
    if (previousAcr === undefined) delete process.env.OIDC_PLATFORM_ADMIN_ACR;
    else process.env.OIDC_PLATFORM_ADMIN_ACR = previousAcr;
  }
});

test("denies missing trusted identity before database access", async () => {
  const { service, calls } = setup();
  await assert.rejects(service.getStandard({ principal: undefined }), error => error.status === 403);
  assert.equal(calls.grant, 0);
  assert.equal(calls.audit, 0);
});
