const test = require("node:test");
const assert = require("node:assert/strict");
const { createInstitutionalReportDefinition } = require("../dist/analytics/institutional-report-definition-policy");

const valid = {
  reportId: "academic.enrolment-summary",
  version: "1.0.0",
  title: "Enrolment summary",
  description: "A bounded summary of enrolment by programme and academic term.",
  domain: "academic",
  sourceRef: "academic.enrolments.v1",
  requiredPermissions: ["academic.report.read"],
  columns: [
    { columnId: "programme", label: "Programme", field: "programme.code", type: "string", classification: "internal" },
    { columnId: "enrolled", label: "Enrolled learners", field: "enrolment.count", type: "number", classification: "internal" }
  ],
  dimensions: ["programme.code", "academicTerm.code"],
  defaultWindowDays: 90,
  maxWindowDays: 365,
  maxRows: 500,
  visibility: "tenant_private",
  minimumCohortSize: 1,
  lifecycle: "draft"
};

test("normalizes and freezes a valid institutional report definition", () => {
  const report = createInstitutionalReportDefinition(valid);
  assert.equal(report.reportId, valid.reportId);
  assert.equal(report.schemaVersion, 1);
  assert.ok(Object.isFrozen(report));
  assert.ok(Object.isFrozen(report.columns));
  assert.ok(Object.isFrozen(report.requiredPermissions));
});

test("rejects non-plain objects, unknown fields and malformed identifiers", () => {
  assert.throws(() => createInstitutionalReportDefinition(null));
  assert.throws(() => createInstitutionalReportDefinition({ ...valid, injected: true }));
  assert.throws(() => createInstitutionalReportDefinition({ ...valid, reportId: "../unsafe" }));
  assert.throws(() => createInstitutionalReportDefinition({ ...valid, version: "v1" }));
});

test("rejects missing permissions, duplicate permission scopes and malformed columns", () => {
  assert.throws(() => createInstitutionalReportDefinition({ ...valid, requiredPermissions: [] }));
  assert.throws(() => createInstitutionalReportDefinition({ ...valid, requiredPermissions: ["academic.report.read", "academic.report.read"] }));
  assert.throws(() => createInstitutionalReportDefinition({ ...valid, columns: [{ ...valid.columns[0], columnId: "bad id" }] }));
  assert.throws(() => createInstitutionalReportDefinition({ ...valid, columns: [valid.columns[0], valid.columns[0]] }));
});

test("rejects person-identifying columns and dimensions", () => {
  assert.throws(() => createInstitutionalReportDefinition({
    ...valid, columns: [{ ...valid.columns[0], field: "student.email" }]
  }));
  assert.throws(() => createInstitutionalReportDefinition({ ...valid, dimensions: ["student.studentId"] }));
  assert.throws(() => createInstitutionalReportDefinition({ ...valid, dimensions: ["programme.code", "programme.code"] }));
});

test("enforces bounded windows, row caps and cohort thresholds", () => {
  assert.throws(() => createInstitutionalReportDefinition({ ...valid, maxWindowDays: 3661 }));
  assert.throws(() => createInstitutionalReportDefinition({ ...valid, defaultWindowDays: 400, maxWindowDays: 365 }));
  assert.throws(() => createInstitutionalReportDefinition({ ...valid, maxRows: 10001 }));
  assert.throws(() => createInstitutionalReportDefinition({ ...valid, visibility: "platform_aggregate_only", minimumCohortSize: 9 }));
});

test("prevents confidential columns in platform aggregate reports", () => {
  assert.throws(() => createInstitutionalReportDefinition({
    ...valid,
    visibility: "platform_aggregate_only",
    minimumCohortSize: 10,
    columns: [{ ...valid.columns[0], classification: "confidential" }]
  }));
  const report = createInstitutionalReportDefinition({
    ...valid, visibility: "platform_aggregate_only", minimumCohortSize: 10
  });
  assert.equal(report.visibility, "platform_aggregate_only");
});

test("rejects unsupported lifecycle, types, permissions and unsafe source references", () => {
  assert.throws(() => createInstitutionalReportDefinition({ ...valid, lifecycle: "published" }));
  assert.throws(() => createInstitutionalReportDefinition({ ...valid, columns: [{ ...valid.columns[0], type: "html" }] }));
  assert.throws(() => createInstitutionalReportDefinition({ ...valid, requiredPermissions: ["*"] }));
  assert.throws(() => createInstitutionalReportDefinition({ ...valid, sourceRef: "https://example.com" }));
});


test("rejects accessor-backed and hostile report definition objects without invoking getters", () => {
  let getterCalls = 0;
  const accessorInput = { ...valid };
  Object.defineProperty(accessorInput, "title", {
    enumerable: true,
    get() { getterCalls++; return "Injected report title"; }
  });
  assert.throws(() => createInstitutionalReportDefinition(accessorInput), /data properties/);
  assert.equal(getterCalls, 0);

  const revoked = Proxy.revocable({ ...valid }, {});
  revoked.revoke();
  assert.throws(() => createInstitutionalReportDefinition(revoked.proxy));
});

test("rejects sparse, accessor-backed, proxied and extended report arrays", () => {
  const sparse = ["academic.report.read"];
  delete sparse[0];
  assert.throws(() => createInstitutionalReportDefinition({ ...valid, requiredPermissions: sparse }));

  let getterCalls = 0;
  const accessorPermissions = ["academic.report.read"];
  Object.defineProperty(accessorPermissions, "0", {
    enumerable: true,
    configurable: true,
    get() { getterCalls++; return "academic.report.read"; }
  });
  assert.throws(() => createInstitutionalReportDefinition({ ...valid, requiredPermissions: accessorPermissions }));
  assert.equal(getterCalls, 0);

  const extended = ["academic.report.read"];
  (extended as any).unexpected = true;
  assert.throws(() => createInstitutionalReportDefinition({ ...valid, requiredPermissions: extended }));

  const revoked = Proxy.revocable(["academic.report.read"], {});
  revoked.revoke();
  assert.throws(() => createInstitutionalReportDefinition({ ...valid, requiredPermissions: revoked.proxy }));
});

test("rejects accessor-backed and proxied column records before reading their fields", () => {
  let getterCalls = 0;
  const column = { ...valid.columns[0] };
  Object.defineProperty(column, "field", {
    enumerable: true,
    get() { getterCalls++; return "programme.code"; }
  });
  assert.throws(() => createInstitutionalReportDefinition({ ...valid, columns: [column] }));
  assert.equal(getterCalls, 0);

  const revoked = Proxy.revocable({ ...valid.columns[0] }, {});
  revoked.revoke();
  assert.throws(() => createInstitutionalReportDefinition({ ...valid, columns: [revoked.proxy] }));
});
