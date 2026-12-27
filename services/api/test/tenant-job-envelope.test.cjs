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

test("malformed principal entitlements and attributes are rejected before verification", async () => {
  let verifierCalled = false;
  const verifier = { verify: async () => { verifierCalled = true; return true; } };
  const invalidPrincipals = [
    { principal: { subjectId: "worker", tenantIds: ["university-a"], roles: ["records", "records"] }, error: ForbiddenException },
    { principal: { subjectId: "worker", tenantIds: ["university-a"], permissions: [" "] }, error: ForbiddenException },
    { principal: { subjectId: "worker", tenantIds: ["university-a"], mfaVerified: "yes" }, error: ForbiddenException },
    { principal: { subjectId: "worker", tenantIds: ["university-a"], activeTenantId: "university-b" }, error: ForbiddenException },
    { principal: { subjectId: "worker", tenantIds: ["university-a"], attributes: { clearance: Number.POSITIVE_INFINITY } }, error: UnauthorizedException },
    { principal: { subjectId: "worker", tenantIds: ["university-a"], attributes: { department: "x".repeat(1025) } }, error: ForbiddenException }
  ];
  for (const { principal, error } of invalidPrincipals) {
    await assert.rejects(
      verifyTenantJobEnvelope(envelope({ principal }), verifier, { now }),
      error
    );
  }
  assert.equal(verifierCalled, false);
});

test("job principal subject identifiers use the same 128-character bound as tenant execution context", async () => {
  await assert.rejects(
    verifyTenantJobEnvelope(envelope({ principal: { subjectId: "s".repeat(129), tenantIds: ["university-a"] } }), acceptingVerifier, { now }),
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

test("principal entitlements and attributes are immutable before verifier execution", async () => {
  const original = envelope({
    principal: {
      subjectId: "service-worker",
      tenantIds: ["university-a"],
      roles: ["records-worker"],
      permissions: ["academic.records.process"],
      attributes: { department: "science", clearance: 2 }
    }
  });
  let verifierSnapshot;
  const verification = verifyTenantJobEnvelope(original, {
    verify: async (candidate) => {
      verifierSnapshot = candidate;
      assert.equal(Object.isFrozen(candidate.principal), true);
      assert.equal(Object.isFrozen(candidate.principal.tenantIds), true);
      assert.equal(Object.isFrozen(candidate.principal.roles), true);
      assert.equal(Object.isFrozen(candidate.principal.permissions), true);
      assert.equal(Object.isFrozen(candidate.principal.attributes), true);
      await Promise.resolve();
      return true;
    }
  }, { now });

  // Mutate the producer-owned object while the verifier is awaiting work.
  original.principal.roles[0] = "platform-admin";
  original.principal.permissions[0] = "platform.*";
  original.principal.attributes.department = "law";

  const verified = await verification;
  assert.deepEqual(verifierSnapshot.principal.roles, ["records-worker"]);
  assert.deepEqual(verifierSnapshot.principal.permissions, ["academic.records.process"]);
  assert.equal(verifierSnapshot.principal.attributes.department, "science");
  assert.deepEqual(verified.principal.roles, ["records-worker"]);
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
  const customPrototypeArray = ["record-1"];
  Object.setPrototypeOf(customPrototypeArray, Object.create(Array.prototype));
  await assert.rejects(
    verifyTenantJobEnvelope(envelope({ payload: customPrototypeArray }), acceptingVerifier, { now }),
    UnauthorizedException
  );
});

test("oversized and deeply nested job JSON is rejected before verification", async () => {
  let verifierCalled = false;
  const verifier = { verify: async () => { verifierCalled = true; return true; } };
  await assert.rejects(
    verifyTenantJobEnvelope(envelope({ payload: Array.from({ length: 1001 }, () => "x") }), verifier, { now }),
    UnauthorizedException
  );

  let deeplyNested = {};
  let cursor = deeplyNested;
  for (let index = 0; index < 34; index += 1) {
    cursor.child = {};
    cursor = cursor.child;
  }
  await assert.rejects(
    verifyTenantJobEnvelope(envelope({ payload: deeplyNested }), verifier, { now }),
    UnauthorizedException
  );
  assert.equal(verifierCalled, false);
});

test("job JSON accessors are rejected without executing getters", async () => {
  let getterExecuted = false;
  const payload = {};
  Object.defineProperty(payload, "secret", {
    enumerable: true,
    get() {
      getterExecuted = true;
      return "unexpected";
    }
  });
  await assert.rejects(
    verifyTenantJobEnvelope(envelope({ payload }), acceptingVerifier, { now }),
    UnauthorizedException
  );
  assert.equal(getterExecuted, false);
});

test("symbol and hidden properties are rejected as non-JSON input", async () => {
  const payload = { recordId: "record-1" };
  Object.defineProperty(payload, Symbol("hidden"), { value: "not-json" });
  await assert.rejects(
    verifyTenantJobEnvelope(envelope({ payload }), acceptingVerifier, { now }),
    UnauthorizedException
  );

  const arrayPayload = ["record-1"];
  arrayPayload.metadata = "not-json";
  await assert.rejects(
    verifyTenantJobEnvelope(envelope({ payload: arrayPayload }), acceptingVerifier, { now }),
    UnauthorizedException
  );

  const hiddenIndexPayload = [];
  Object.defineProperty(hiddenIndexPayload, "0", { value: "record-1", enumerable: false });
  hiddenIndexPayload.length = 1;
  await assert.rejects(
    verifyTenantJobEnvelope(envelope({ payload: hiddenIndexPayload }), acceptingVerifier, { now }),
    UnauthorizedException
  );
});

test("envelope metadata accessors are rejected without executing getters", async () => {
  let getterExecuted = false;
  const input = envelope();
  Object.defineProperty(input, "jobId", {
    enumerable: true,
    get() {
      getterExecuted = true;
      return "job-forged";
    }
  });
  await assert.rejects(
    verifyTenantJobEnvelope(input, acceptingVerifier, { now }),
    UnauthorizedException
  );
  assert.equal(getterExecuted, false);
});

test("invalid verifier timing configuration is rejected", async () => {
  await assert.rejects(
    verifyTenantJobEnvelope(envelope(), acceptingVerifier, { now, maximumLifetimeMs: Number.NaN }),
    /Invalid tenant job verification configuration/
  );
});


test("concurrent verified jobs retain isolated tenant contexts across asynchronous interleaving", async () => {
  const context = new TenantContextService();
  let release;
  const barrier = new Promise((resolve) => { release = resolve; });
  let arrivals = 0;

  const run = (tenantId, subjectId) => runVerifiedTenantJob(
    context,
    envelope({
      jobId: `job-${tenantId}`,
      tenantId,
      principal: { subjectId, tenantIds: [tenantId], permissions: ["academic.records.process"] }
    }),
    acceptingVerifier,
    async () => {
      const before = context.require();
      arrivals += 1;
      if (arrivals === 2) release();
      await barrier;
      await Promise.resolve();
      const after = context.require();
      return {
        tenantId: context.tenantId,
        subjectId: after.subjectId,
        beforeTenantId: before.tenantId,
        afterTenantId: after.tenantId
      };
    },
    { now }
  );

  const [tenantA, tenantB] = await Promise.all([
    run("university-a", "worker-a"),
    run("university-b", "worker-b")
  ]);

  assert.deepEqual(tenantA, {
    tenantId: "university-a",
    subjectId: "worker-a",
    beforeTenantId: "university-a",
    afterTenantId: "university-a"
  });
  assert.deepEqual(tenantB, {
    tenantId: "university-b",
    subjectId: "worker-b",
    beforeTenantId: "university-b",
    afterTenantId: "university-b"
  });
  assert.equal(context.current, undefined);
});

test("tenant context is restored when verified job callback rejects", async () => {
  const context = new TenantContextService();
  const failure = new Error("job handler failed");

  await assert.rejects(
    runVerifiedTenantJob(
      context,
      envelope(),
      acceptingVerifier,
      async () => {
        await Promise.resolve();
        assert.equal(context.tenantId, "university-a");
        throw failure;
      },
      { now }
    ),
    (error) => error === failure
  );

  assert.equal(context.current, undefined);
});


test("aggregate job JSON budget includes escaped string expansion", async () => {
  let verifierCalled = false;
  const payload = { controlData: "\u0000".repeat(200_000) };
  await assert.rejects(
    verifyTenantJobEnvelope(
      envelope({ payload }),
      { verify: async () => { verifierCalled = true; return true; } },
      { now }
    ),
    UnauthorizedException
  );
  assert.equal(verifierCalled, false, "escaped oversized payloads must be rejected before verification");
});

test("aggregate job payload size is capped even when each individual string is valid", async () => {
  let verifierCalled = false;
  const payload = Object.fromEntries(
    Array.from({ length: 400 }, (_, index) => [`field-${index}`, "x".repeat(3000)])
  );
  await assert.rejects(
    verifyTenantJobEnvelope(
      envelope({ payload }),
      { verify: async () => { verifierCalled = true; return true; } },
      { now }
    ),
    UnauthorizedException
  );
  assert.equal(verifierCalled, false, "oversized payloads must be rejected before cryptographic verification");
});

test("Proxy-backed and revoked Proxy job payloads are rejected before traps execute", async () => {
  let traps = 0;
  const hostile = new Proxy({ recordId: "record-1" }, {
    getPrototypeOf() { traps++; throw new Error("prototype trap"); },
    ownKeys() { traps++; throw new Error("keys trap"); },
    getOwnPropertyDescriptor() { traps++; throw new Error("descriptor trap"); }
  });
  await assert.rejects(
    verifyTenantJobEnvelope(envelope({ payload: hostile }), acceptingVerifier, { now }),
    UnauthorizedException
  );

  const revoked = Proxy.revocable([], {});
  revoked.revoke();
  await assert.rejects(
    verifyTenantJobEnvelope(envelope({ payload: revoked.proxy }), acceptingVerifier, { now }),
    UnauthorizedException
  );
  assert.equal(traps, 0);
});

test("Proxy-backed and revoked Proxy envelopes fail closed without invoking traps", async () => {
  let traps = 0;
  const hostile = new Proxy(envelope(), {
    getPrototypeOf() { traps++; throw new Error("prototype trap"); },
    ownKeys() { traps++; throw new Error("keys trap"); },
    getOwnPropertyDescriptor() { traps++; throw new Error("descriptor trap"); }
  });
  await assert.rejects(
    verifyTenantJobEnvelope(hostile, acceptingVerifier, { now }),
    UnauthorizedException
  );

  const revoked = Proxy.revocable(envelope(), {});
  revoked.revoke();
  await assert.rejects(
    verifyTenantJobEnvelope(revoked.proxy, acceptingVerifier, { now }),
    UnauthorizedException
  );
  assert.equal(traps, 0);
});
