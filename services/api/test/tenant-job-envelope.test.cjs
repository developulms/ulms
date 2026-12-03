const test = require("node:test");
const assert = require("node:assert/strict");
const { UnauthorizedException, ForbiddenException } = require("@nestjs/common");
const { TenantContextService } = require("../dist/tenancy/tenant-context.service");
const {
  runVerifiedTenantJob,
  verifyTenantJobEnvelope
} = require("../dist/tenancy/tenant-job-envelope");

const now = 1_800_000_000_000;
function envelope(overrides = {}) {
  return {
    jobId: "job-123",
    tenantId: "university-a",
    issuedAt: now - 1000,
    expiresAt: now + 60_000,
    principal: {
      subjectId: "service-worker",
      tenantIds: ["university-a"],
      permissions: ["academic.records.process"]
    },
    payload: { recordId: "record-1" },
    signature: "signed-envelope-placeholder",
    ...overrides
  };
}

const acceptingVerifier = { verify: async () => true };

test("verified job establishes tenant context across asynchronous work", async () => {
  const context = new TenantContextService();
  const result = await runVerifiedTenantJob(
    context,
    envelope(),
    acceptingVerifier,
    async (verified) => {
      await Promise.resolve();
      return {
        tenantId: context.tenantId,
        subjectId: context.require().subjectId,
        jobId: verified.jobId
      };
    },
    { now }
  );
  assert.deepEqual(result, {
    tenantId: "university-a",
    subjectId: "service-worker",
    jobId: "job-123"
  });
  assert.equal(context.current, undefined);
});

test("unverified signatures never establish tenant context", async () => {
  const context = new TenantContextService();
  await assert.rejects(
    runVerifiedTenantJob(context, envelope(), { verify: async () => false }, () => context.tenantId, { now }),
    UnauthorizedException
  );
  assert.equal(context.current, undefined);
});

test("expired, future-issued and overlong envelopes are rejected", async () => {
  const verifier = acceptingVerifier;
  await assert.rejects(
    verifyTenantJobEnvelope(envelope({ expiresAt: now }), verifier, { now }),
    UnauthorizedException
  );
  await assert.rejects(
    verifyTenantJobEnvelope(envelope({ issuedAt: now + 31_000 }), verifier, { now }),
    UnauthorizedException
  );
  await assert.rejects(
    verifyTenantJobEnvelope(envelope({ expiresAt: now + 20 * 60_000 }), verifier, { now }),
    UnauthorizedException
  );
});

test("job principal must be a member of the envelope tenant", async () => {
  await assert.rejects(
    verifyTenantJobEnvelope(
      envelope({ principal: { subjectId: "service-worker", tenantIds: ["university-b"] } }),
      acceptingVerifier,
      { now }
    ),
    ForbiddenException
  );
});

test("malformed job identifiers and signature fields are rejected", async () => {
  await assert.rejects(
    verifyTenantJobEnvelope(envelope({ jobId: " " }), acceptingVerifier, { now }),
    UnauthorizedException
  );
  await assert.rejects(
    verifyTenantJobEnvelope(envelope({ signature: "" }), acceptingVerifier, { now }),
    UnauthorizedException
  );
});

test("verifier exceptions fail closed", async () => {
  await assert.rejects(
    verifyTenantJobEnvelope(envelope(), { verify: async () => { throw new Error("key service unavailable"); } }, { now }),
    UnauthorizedException
  );
});

test("verified payload is an immutable JSON snapshot before signature verification", async () => {
  const original = envelope();
  let verifiedSnapshot;
  const verifier = {
    verify: async (candidate) => {
      verifiedSnapshot = candidate;
      return true;
    }
  };
  const verified = await verifyTenantJobEnvelope(original, verifier, { now });
  original.payload.recordId = "tampered-after-verification";
  assert.equal(verified.payload.recordId, "record-1");
  assert.equal(Object.isFrozen(verified.payload), true);
  assert.equal(Object.isFrozen(verifiedSnapshot.principal.tenantIds), true);
});

test("cyclic and prototype-bearing job payloads are rejected", async () => {
  const cyclic = {};
  cyclic.self = cyclic;
  await assert.rejects(
    verifyTenantJobEnvelope(envelope({ payload: cyclic }), acceptingVerifier, { now }),
    UnauthorizedException
  );
  await assert.rejects(
    verifyTenantJobEnvelope(envelope({ payload: new Date() }), acceptingVerifier, { now }),
    UnauthorizedException
  );
});

test("invalid verifier timing configuration is rejected", async () => {
  await assert.rejects(
    verifyTenantJobEnvelope(envelope(), acceptingVerifier, { now, maximumLifetimeMs: Number.NaN }),
    /Invalid tenant job verification configuration/
  );
});
