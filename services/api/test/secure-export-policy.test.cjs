const test = require("node:test");
const assert = require("node:assert/strict");
const {
  createSecureExportRequestPlan,
  evaluateSecureExportExecution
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
  const pendingExecution = evaluateSecureExportExecution(pending, { tenantId: "tenant-a", requesterSubjectId: "subject-1", reportId: "enrolment-summary", reportVersion: "1.2.0", reportActive: true, requesterActive: true, permissionGranted: true, recipientReferences: [recipientA], approvalStillValid: true }, now);
  assert.equal(pendingExecution.allowed, false);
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
  const aggregate = createSecureExportRequestPlan(request(), baseContext(), report({ visibility: "platform_aggregate_only", minimumCohortSize: 10 }), now);
  assert.equal(aggregate.canQueue, false);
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
  const execution = {
    tenantId: "tenant-a",
    requesterSubjectId: "subject-1",
    reportId: "enrolment-summary",
    reportVersion: "1.2.0",
    reportActive: true,
    requesterActive: true,
    permissionGranted: true,
    recipientReferences: [recipientA],
    approvalStillValid: true
  };
  assert.equal(evaluateSecureExportExecution(plan, execution, now).allowed, true);
  assert.equal(evaluateSecureExportExecution(plan, { ...execution, reportVersion: "1.1.0" }, now).allowed, false);
  assert.equal(evaluateSecureExportExecution(plan, { ...execution, requesterActive: false }, now).allowed, false);
  assert.equal(evaluateSecureExportExecution(plan, { ...execution, permissionGranted: false }, now).allowed, false);
  assert.equal(evaluateSecureExportExecution(plan, { ...execution, recipientReferences: [recipientB] }, now).allowed, false);
});

test("execution-time evaluation fails closed when tenant or report state changes", () => {
  const plan = createSecureExportRequestPlan(request(), baseContext(), report(), now);
  const result = evaluateSecureExportExecution(plan, {
    tenantId: "tenant-b",
    requesterSubjectId: "subject-1",
    reportId: "enrolment-summary",
    reportVersion: "1.2.0",
    reportActive: true,
    requesterActive: true,
    permissionGranted: true,
    recipientReferences: [recipientA],
    approvalStillValid: true
  }, now);
  assert.equal(result.allowed, false);
  assert.equal(result.mustRejectWithoutFallback, true);
});
