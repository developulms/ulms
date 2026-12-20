import test from "node:test";
import assert from "node:assert/strict";
import { validateReportExportJob } from "./report-export-contract.mjs";

const base = {
  exportId: "export-123", reportId: "report-456", status: "READY",
  createdAt: "2026-12-20T10:00:00.000Z", expiresAt: "2026-12-20T11:00:00.000Z",
  rowCount: 42, downloadPath: "/api/reports/exports/export-123/download"
};

test("accepts a ready export only when its requested identities match", () => {
  const result = validateReportExportJob(base, { exportId: "export-123", reportId: "report-456" });
  assert.equal(result.downloadPath, base.downloadPath);
  assert.equal(Object.isFrozen(result), true);
});

test("rejects a response for a different export or report", () => {
  assert.throws(() => validateReportExportJob(base, { exportId: "other" }), /requested export/);
  assert.throws(() => validateReportExportJob(base, { reportId: "other" }), /requested report/);
});

test("rejects external, protocol-relative and malformed download paths", () => {
  for (const downloadPath of ["https://evil.invalid/file", "//evil.invalid/file", "/\\\\evil.invalid/file", "/bad path"]) {
    assert.throws(() => validateReportExportJob({ ...base, downloadPath }), /safe same-origin/);
  }
});

test("only ready jobs may expose a download path", () => {
  assert.throws(() => validateReportExportJob({ ...base, status: "PROCESSING" }), /only valid for a ready/);
  const queued = validateReportExportJob({ ...base, status: "QUEUED", downloadPath: undefined });
  assert.equal(queued.status, "QUEUED");
});

test("requires ordered ISO timestamps and a nonnegative safe row count", () => {
  assert.throws(() => validateReportExportJob({ ...base, expiresAt: base.createdAt }), /timestamps/);
  assert.throws(() => validateReportExportJob({ ...base, rowCount: -1 }), /row count/);
  assert.throws(() => validateReportExportJob({ ...base, createdAt: "yesterday" }), /timestamps/);
  assert.throws(() => validateReportExportJob({ ...base, createdAt: "2026-12-20T10:00:00+01:00" }), /timestamps/);
  assert.throws(() => validateReportExportJob({ ...base, createdAt: "2026-02-30T10:00:00.000Z" }), /timestamps/);
  assert.throws(() => validateReportExportJob({ ...base, createdAt: "2026-12-20T10:00:00.1Z" }), /timestamps/);
});

test("failed jobs expose a stable failure code, never a download path", () => {
  const failed = validateReportExportJob({ ...base, status: "FAILED", downloadPath: undefined, failureCode: "SOURCE_UNAVAILABLE" });
  assert.equal(failed.failureCode, "SOURCE_UNAVAILABLE");
  assert.throws(() => validateReportExportJob({ ...base, status: "FAILED", downloadPath: undefined }), /failure code/);
  assert.throws(() => validateReportExportJob({ ...base, status: "FAILED", downloadPath: undefined, failureCode: "internal error" }), /failure code/);
});

test("rejects unknown status and malformed response containers", () => {
  assert.throws(() => validateReportExportJob(null), TypeError);
  assert.throws(() => validateReportExportJob({ ...base, status: "DONE" }), /status/);
  assert.throws(() => validateReportExportJob({ ...base, tenantId: "tenant-a" }), /unsupported/);
  const accessorResponse = {};
  Object.defineProperty(accessorResponse, "exportId", { enumerable: true, get() { throw new Error("getter must not execute"); } });
  assert.throws(() => validateReportExportJob(accessorResponse), /accessor-backed/);
});
