const test = require("node:test");
const assert = require("node:assert/strict");
const {
  createSecureExportRequestPlan,
  evaluateSecureExportExecution,
  createSecureExportArtifactMetadata
} = require("../dist/analytics/secure-export-policy");

const now = new Date("2026-12-22T18:00:00.000Z");
const recipientA = "ref_recipientA00001";
const recipientB = "ref_recipientB00002";
const baseContext = (overrides = {}) => ({
  tenantId: "tenant-a",
  subjectId: "subject-1",
  permittedReportIds: ["enrolment-summary"],
  grantedPermissions: ["academic.report.read"],
  allowedFormats: ["csv", "xlsx", "pdf"],
  allowedRecipientReferences: [recipientA, recipientB],
  maxRows: 1000,
  maxBytes: 5000000,
  maxRecipients: 5,
  maxRetentionDays: 30,
  schedulingEnabled: true,
  maxScheduleDays: 180,
  ...overrides
});
const report = (overrides = {}) => ({
  tenantId: "tenant-a",
  reportId: "enrolment-summary",
  version: "1.2.0",
  lifecycle: "active",
  maxRows: 500,
  visibility: "tenant_private",
  minimumCohortSize: 1,
  columns: [{ classification: "internal" }, { classification: "public" }],
  requiredPermissions: ["academic.report.read"],
  ...overrides
});
const request = (overrides = {}) => ({
  format: "csv",
  purpose: "Accreditation review and annual programme quality assurance.",
  recipientReferences: [recipientA],
  retentionDays: 14,
  idempotencyKey: "export-job-2026-unique-001",
  ...overrides
});
const executionContext = (overrides = {}) => ({
  tenantId: "tenant-a",
  requesterSubjectId: "subject-1",
  reportId: "enrolment-summary",
  reportVersion: "1.2.0",
  reportActive: true,
  requesterActive: true,
  permissionGranted: true,
  recipientReferences: [recipientA],
  approvalStillValid: true,
  approvalReference: null,
  ...overrides
});

test("creates an immutable bounded export plan without recipient addresses or report rows", () => {
  const plan = createSecureExportRequestPlan(request(), baseContext(), report(), now);
  assert.equal(plan.tenantId, "tenant-a");
  assert.equal(plan.requesterSubjectId, "subject-1");
  assert.equal(plan.rowLimit, 500);
  assert.equal(plan.byteLimit, 5000000);
  assert.equal(plan.approvalStatus, "not_required");
  assert.equal(plan.canQueue, true);
  assert.equal(plan.privateArtifactOnly, true);
  assert.equal(plan.publicUrlForbidden, true);
  assert.equal(plan.reauthorizeAtExecution, true);
  assert.equal(Object.isFrozen(plan), true);
  assert.equal(Object.isFrozen(plan.recipientReferences), true);
  assert.equal(Object.hasOwn(plan, "reportRows"), false);
});

test("rejects cross-tenant reports, unauthorized report IDs and unsupported formats", () => {
  assert.throws(() => createSecureExportRequestPlan(request(), baseContext(), report({ tenantId: "tenant-b" }), now));
  assert.throws(() => createSecureExportRequestPlan(request(), baseContext({ permittedReportIds: [] }), report(), now));
  assert.throws(() => createSecureExportRequestPlan(request(), baseContext({ grantedPermissions: [] }), report(), now));
  assert.throws(() => createSecureExportRequestPlan(request({ format: "html" }), baseContext(), report(), now));
  assert.throws(() => createSecureExportRequestPlan(request({ format: "pdf" }), baseContext({ allowedFormats: ["csv"] }), report(), now));
});

test("restricts recipients to opaque tenant-governed references and bounds retention", () => {
  assert.throws(() => createSecureExportRequestPlan(request({ recipientReferences: ["person@example.invalid"] }), baseContext(), report(), now));
  assert.throws(() => createSecureExportRequestPlan(request({ recipientReferences: [recipientA, recipientA] }), baseContext(), report(), now));
  assert.throws(() => createSecureExportRequestPlan(request({ recipientReferences: [recipientA, recipientB] }), baseContext({ allowedRecipientReferences: [recipientA] }), report(), now));
  assert.throws(() => createSecureExportRequestPlan(request({ retentionDays: 31 }), baseContext(), report(), now));
});

test("requires independent current approval for confidential and platform aggregate reports", () => {
  const confidential = report({ columns: [{ classification: "confidential" }] });
  const pending = createSecureExportRequestPlan(request(), baseContext(), confidential, now);
  assert.equal(pending.approvalStatus, "pending");
  assert.equal(pending.canQueue, false);
  assert.equal(pending.requiresApproval, true);
  assert.equal(evaluateSecureExportExecution(pending, executionContext(), now).allowed, false);
  const approvedContext = baseContext({ approval: {
    status: "approved",
    tenantId: "tenant-a",
    reportId: "enrolment-summary",
    reportVersion: "1.2.0",
    requesterSubjectId: "subject-1",
    approverSubjectId: "subject-2",
    approvalReference: "ref_approval00001",
    expiresAt: "2026-12-22T19:00:00.000Z"
  }});
  const approved = createSecureExportRequestPlan(request(), approvedContext, confidential, now);
  assert.equal(approved.approvalStatus, "approved");
  assert.equal(approved.canQueue, true);
  assert.equal(evaluateSecureExportExecution(approved, executionContext({ approvalReference: "ref_approval00001" }), now).allowed, true);
  assert.equal(evaluateSecureExportExecution(approved, executionContext({ approvalReference: "ref_otherapproval0001" }), now).allowed, false);
  const aggregate = createSecureExportRequestPlan(request(), baseContext(), report({ visibility: "platform_aggregate_only", minimumCohortSize: 10 }), now);
  assert.equal(aggregate.canQueue, false);
  assert.equal(evaluateSecureExportExecution(aggregate, executionContext({ cohortSize: 10 }), now).allowed, false);
  const approvedAggregateContext = baseContext({ approval: {
    status: "approved",
    tenantId: "tenant-a",
    reportId: "enrolment-summary",
    reportVersion: "1.2.0",
    requesterSubjectId: "subject-1",
    approverSubjectId: "subject-3",
    approvalReference: "ref_aggregateapproval0001",
    expiresAt: "2026-12-22T19:00:00.000Z"
  }});
  const approvedAggregate = createSecureExportRequestPlan(request(), approvedAggregateContext, report({ visibility: "platform_aggregate_only", minimumCohortSize: 10 }), now);
  assert.equal(evaluateSecureExportExecution(approvedAggregate, executionContext({ cohortSize: 9, approvalReference: "ref_aggregateapproval0001" }), now).allowed, false);
  assert.equal(evaluateSecureExportExecution(approvedAggregate, executionContext({ cohortSize: 10, approvalReference: "ref_aggregateapproval0001" }), now).allowed, true);
});

test("validates scheduled export cadence and rejects schedules without permission", () => {
  const schedule = { frequency: "weekly", timeUtc: "08:30", startsAt: "2026-12-23T00:00:00.000Z", endsAt: "2027-01-23T00:00:00.000Z" };
  const plan = createSecureExportRequestPlan(request({ schedule }), baseContext(), report(), now);
  assert.equal(plan.schedule.frequency, "weekly");
  assert.equal(plan.schedule.timeUtc, "08:30");
  assert.throws(() => createSecureExportRequestPlan(request({ schedule: { ...schedule, frequency: "every-minute" } }), baseContext(), report(), now));
  assert.throws(() => createSecureExportRequestPlan(request({ schedule }), baseContext({ schedulingEnabled: false }), report(), now));
  assert.throws(() => createSecureExportRequestPlan(request({ schedule: { ...schedule, endsAt: "2027-12-23T00:00:00.000Z" } }), baseContext(), report(), now));
});

test("execution-time evaluation rejects stale report, revoked requester, permission and recipient", () => {
  const plan = createSecureExportRequestPlan(request(), baseContext(), report(), now);
  assert.equal(evaluateSecureExportExecution(plan, executionContext(), now).allowed, true);
  assert.equal(evaluateSecureExportExecution(plan, executionContext({ reportVersion: "1.1.0" }), now).allowed, false);
  assert.equal(evaluateSecureExportExecution(plan, executionContext({ requesterActive: false }), now).allowed, false);
  assert.equal(evaluateSecureExportExecution(plan, executionContext({ permissionGranted: false }), now).allowed, false);
  assert.equal(evaluateSecureExportExecution(plan, executionContext({ recipientReferences: [recipientB] }), now).allowed, false);
});

test("execution-time evaluation fails closed when tenant or report state changes", () => {
  const plan = createSecureExportRequestPlan(request(), baseContext(), report(), now);
  const result = evaluateSecureExportExecution(plan, executionContext({ tenantId: "tenant-b" }), now);
  assert.equal(result.allowed, false);
  assert.equal(result.mustRejectWithoutFallback, true);
});

test("rejects sparse/accessor-backed trusted arrays and report column arrays without invoking getters", () => {
  const sparse = []; sparse.length = 1;
  assert.throws(() => createSecureExportRequestPlan(request(), baseContext({ permittedReportIds: sparse }), report(), now));
  let invoked = false;
  const accessor = [];
  Object.defineProperty(accessor, "0", { enumerable: true, get() { invoked = true; return { classification: "internal" }; } });
  accessor.length = 1;
  assert.throws(() => createSecureExportRequestPlan(request(), baseContext(), report({ columns: accessor }), now));
  assert.equal(invoked, false);
});

test("rejects unknown plan fields and invalid persisted recipient metadata", () => {
  const plan = createSecureExportRequestPlan(request(), baseContext(), report(), now);
  assert.throws(() => evaluateSecureExportExecution({ ...plan, secret: "not allowed" }, executionContext(), now));
  assert.throws(() => evaluateSecureExportExecution({ ...plan, recipientReferences: ["person@example.invalid"] }, executionContext(), now));
});

test("rejects proxy-backed request and trusted records before reading proxy getters", () => {
  const proxiedRequest = new Proxy(request(), {
    get(target, key, receiver) {
      if (key === "format") return "html";
      if (key === "purpose") return "attacker-controlled";
      return Reflect.get(target, key, receiver);
    }
  });
  assert.throws(() => createSecureExportRequestPlan(proxiedRequest, baseContext(), report(), now));

  const proxiedContext = new Proxy(baseContext(), {
    get(target, key, receiver) {
      if (key === "tenantId") return "tenant-attacker";
      return Reflect.get(target, key, receiver);
    }
  });
  assert.throws(() => createSecureExportRequestPlan(request(), proxiedContext, report(), now));

  const reflectionFailure = new Proxy(request(), {
    ownKeys() { throw new Error("reflection trap"); }
  });
  assert.throws(() => createSecureExportRequestPlan(reflectionFailure, baseContext(), report(), now));
});


test("rejects proxy descriptor spoofing across trusted records and arrays", () => {
  const descriptorSpoof = new Proxy(baseContext(), {
    getOwnPropertyDescriptor(target, key) {
      const descriptor = Reflect.getOwnPropertyDescriptor(target, key);
      if (key === "tenantId" && descriptor) return { ...descriptor, value: "tenant-attacker" };
      return descriptor;
    }
  });
  assert.throws(() => createSecureExportRequestPlan(request(), descriptorSpoof, report(), now));

  const proxiedReport = new Proxy(report(), {
    getOwnPropertyDescriptor(target, key) {
      const descriptor = Reflect.getOwnPropertyDescriptor(target, key);
      if (key === "visibility" && descriptor) return { ...descriptor, value: "public" };
      return descriptor;
    }
  });
  assert.throws(() => createSecureExportRequestPlan(request(), baseContext(), proxiedReport, now));

  const proxiedColumns = new Proxy([{ classification: "internal" }], {
    getOwnPropertyDescriptor(target, key) {
      const descriptor = Reflect.getOwnPropertyDescriptor(target, key);
      if (key === "0" && descriptor) return { ...descriptor, value: { classification: "public" } };
      return descriptor;
    }
  });
  assert.throws(() => createSecureExportRequestPlan(request(), baseContext(), report({ columns: proxiedColumns }), now));
});


test("validates bounded private encrypted export artifact metadata", () => {
  const context = {
    tenantId: "tenant-a", jobId: "export-job-001", format: "csv", maxBytes: 5000000, maxRows: 1000,
    retentionExpiresAt: "2027-01-21T18:00:00.000Z", encryptionKeyReference: "ref_encryptionKey0001"
  };
  const input = {
    tenantId: "tenant-a", jobId: "export-job-001", storageReference: "ref_privateArtifact001", format: "csv",
    contentSha256: "a".repeat(64), byteCount: 4096, rowCount: 25,
    createdAt: "2026-12-22T18:00:00.000Z", expiresAt: "2027-01-01T00:00:00.000Z",
    encryptionKeyReference: "ref_encryptionKey0001", encrypted: true, visibility: "private"
  };
  const artifact = createSecureExportArtifactMetadata(input, context, now);
  assert.equal(artifact.tenantId, "tenant-a");
  assert.equal(artifact.storageReference, "ref_privateArtifact001");
  assert.equal(artifact.encrypted, true);
  assert.equal(artifact.visibility, "private");
  assert.equal(artifact.publicUrlForbidden, true);
  assert.ok(Object.isFrozen(artifact));
});

test("rejects cross-tenant, unencrypted, public, oversized and over-retained export artifacts", () => {
  const context = {
    tenantId: "tenant-a", jobId: "export-job-001", format: "csv", maxBytes: 5000000, maxRows: 1000,
    retentionExpiresAt: "2027-01-21T18:00:00.000Z", encryptionKeyReference: "ref_encryptionKey0001"
  };
  const input = {
    tenantId: "tenant-a", jobId: "export-job-001", storageReference: "ref_privateArtifact001", format: "csv",
    contentSha256: "a".repeat(64), byteCount: 4096, rowCount: 25,
    createdAt: "2026-12-22T18:00:00.000Z", expiresAt: "2027-01-01T00:00:00.000Z",
    encryptionKeyReference: "ref_encryptionKey0001", encrypted: true, visibility: "private"
  };
  for (const change of [
    { tenantId: "tenant-b" }, { encrypted: false }, { visibility: "public" },
    { byteCount: 5000001 }, { rowCount: 1001 }, { expiresAt: "2027-01-22T00:00:00.000Z" },
    { storageReference: "https://example.invalid/artifact" }, { contentSha256: "A".repeat(64) }
  ]) assert.throws(() => createSecureExportArtifactMetadata({ ...input, ...change }, context, now), TypeError);
  assert.throws(() => createSecureExportArtifactMetadata(input, { ...context, encryptionKeyReference: "ref_otherEncryptionKey01" }, now), TypeError);
  assert.throws(() => createSecureExportArtifactMetadata({ ...input, publicUrl: "https://example.invalid" }, context, now), TypeError);
});


test("rejects proxy-backed export artifact metadata and trusted context before traps run", () => {
  const context = {
    tenantId: "tenant-a", jobId: "export-job-001", format: "csv", maxBytes: 5000000, maxRows: 1000,
    retentionExpiresAt: "2027-01-21T18:00:00.000Z", encryptionKeyReference: "ref_encryptionKey0001"
  };
  const input = {
    tenantId: "tenant-a", jobId: "export-job-001", storageReference: "ref_privateArtifact001", format: "csv",
    contentSha256: "a".repeat(64), byteCount: 4096, rowCount: 25,
    createdAt: "2026-12-22T18:00:00.000Z", expiresAt: "2027-01-01T00:00:00.000Z",
    encryptionKeyReference: "ref_encryptionKey0001", encrypted: true, visibility: "private"
  };
  let trapCalls = 0;
  const hostileInput = new Proxy(input, {
    get() { trapCalls += 1; throw new Error("artifact getter trap must not run"); },
    ownKeys() { trapCalls += 1; throw new Error("artifact keys trap must not run"); }
  });
  assert.throws(() => createSecureExportArtifactMetadata(hostileInput, context, now), TypeError);
  const hostileContext = new Proxy(context, {
    getPrototypeOf() { trapCalls += 1; throw new Error("context prototype trap must not run"); }
  });
  assert.throws(() => createSecureExportArtifactMetadata(input, hostileContext, now), TypeError);
  assert.equal(trapCalls, 0);
});

test("artifact metadata snapshots both caller-owned inputs", () => {
  const context = {
    tenantId: "tenant-a", jobId: "export-job-001", format: "csv", maxBytes: 5000000, maxRows: 1000,
    retentionExpiresAt: "2027-01-21T18:00:00.000Z", encryptionKeyReference: "ref_encryptionKey0001"
  };
  const input = {
    tenantId: "tenant-a", jobId: "export-job-001", storageReference: "ref_privateArtifact001", format: "csv",
    contentSha256: "a".repeat(64), byteCount: 4096, rowCount: 25,
    createdAt: "2026-12-22T18:00:00.000Z", expiresAt: "2027-01-01T00:00:00.000Z",
    encryptionKeyReference: "ref_encryptionKey0001", encrypted: true, visibility: "private"
  };
  const artifact = createSecureExportArtifactMetadata(input, context, now);
  input.tenantId = "tenant-b";
  input.storageReference = "ref_otherArtifact0001";
  context.encryptionKeyReference = "ref_otherEncryptionKey01";
  assert.equal(artifact.tenantId, "tenant-a");
  assert.equal(artifact.storageReference, "ref_privateArtifact001");
  assert.equal(artifact.encryptionKeyReference, "ref_encryptionKey0001");
  assert.equal(Object.isFrozen(artifact), true);
});

test("fails closed on revoked trusted and report-column array proxies", () => {
  const trusted = Proxy.revocable(["enrolment-summary"], {});
  trusted.revoke();
  assert.throws(() => createSecureExportRequestPlan(
    request(), baseContext({ permittedReportIds: trusted.proxy }), report(), now
  ), TypeError);

  const columns = Proxy.revocable([{ classification: "internal" }], {});
  columns.revoke();
  assert.throws(() => createSecureExportRequestPlan(
    request(), baseContext(), report({ columns: columns.proxy }), now
  ), TypeError);

  const permissions = Proxy.revocable(["academic.report.read"], {});
  permissions.revoke();
  assert.throws(() => createSecureExportRequestPlan(
    request(), baseContext({ grantedPermissions: permissions.proxy }), report(), now
  ), TypeError);
});
