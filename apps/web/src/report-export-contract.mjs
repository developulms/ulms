const STATUSES = new Set(["QUEUED", "PROCESSING", "READY", "FAILED", "EXPIRED"]);

function isIsoTimestamp(value) {
  return typeof value === "string" && Number.isFinite(Date.parse(value)) &&
    /^\\d{4}-\\d{2}-\\d{2}T/.test(value);
}

function isSafeRelativeDownloadPath(value) {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//") ||
      value.includes("\\\\") || /[\\u0000-\\u0020]/.test(value)) return false;
  try {
    const parsed = new URL(value, "https://ulms.invalid");
    return parsed.origin === "https://ulms.invalid" && !parsed.username && !parsed.password &&
      parsed.pathname.startsWith("/") && !parsed.pathname.startsWith("//");
  } catch {
    return false;
  }
}

/** Validate an asynchronous report-export response before the UI changes state. */
export function validateReportExportJob(value, expected = {}) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new TypeError("Report export response must be an object.");
  }
  const { exportId, reportId, status, createdAt, expiresAt, rowCount, downloadPath, failureCode } = value;
  if (typeof exportId !== "string" || !exportId.trim() ||
      typeof reportId !== "string" || !reportId.trim()) {
    throw new TypeError("Report export response is missing its identity.");
  }
  if (expected.exportId !== undefined && exportId !== expected.exportId) {
    throw new Error("Report export response does not match the requested export.");
  }
  if (expected.reportId !== undefined && reportId !== expected.reportId) {
    throw new Error("Report export response does not match the requested report.");
  }
  if (!STATUSES.has(status)) throw new TypeError("Report export status is invalid.");
  if (!isIsoTimestamp(createdAt) || !isIsoTimestamp(expiresAt) ||
      Date.parse(expiresAt) <= Date.parse(createdAt)) {
    throw new TypeError("Report export timestamps are invalid.");
  }
  if (!Number.isSafeInteger(rowCount) || rowCount < 0) {
    throw new TypeError("Report export row count is invalid.");
  }
  if (status === "READY") {
    if (!isSafeRelativeDownloadPath(downloadPath)) {
      throw new TypeError("A ready report export requires a safe same-origin download path.");
    }
  } else if (downloadPath !== undefined && downloadPath !== null) {
    throw new TypeError("A download path is only valid for a ready report export.");
  }
  if (status === "FAILED") {
    if (typeof failureCode !== "string" || !failureCode.trim()) {
      throw new TypeError("A failed report export requires a failure code.");
    }
  } else if (failureCode !== undefined && failureCode !== null) {
    throw new TypeError("A failure code is only valid for a failed report export.");
  }
  return Object.freeze({ exportId, reportId, status, createdAt, expiresAt, rowCount,
    ...(status === "READY" ? { downloadPath } : {}),
    ...(status === "FAILED" ? { failureCode } : {}) });
}
