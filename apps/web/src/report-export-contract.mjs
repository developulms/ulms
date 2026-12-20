const STATUSES = new Set(["QUEUED", "PROCESSING", "READY", "FAILED", "EXPIRED"]);
const FAILURE_CODE = /^[A-Z][A-Z0-9_]{0,63}$/;
const UTC_TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/;

function isIsoTimestamp(value) {
  if (typeof value !== "string" || !UTC_TIMESTAMP.test(value)) return false;
  const parsed = new Date(value);
  return Number.isFinite(parsed.getTime()) &&
    parsed.toISOString().replace(/\.000Z$/, "Z") === value.replace(/\.000Z$/, "Z");
}

function isSafeRelativeDownloadPath(value) {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//") ||
      value.includes("\\") || /[\u0000-\u0020]/.test(value)) return false;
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
  if (!value || typeof value !== "object" || Array.isArray(value) ||
      (Object.getPrototypeOf(value) !== Object.prototype && Object.getPrototypeOf(value) !== null)) {
    throw new TypeError("Report export response must be a plain object.");
  }
  const allowed = new Set(["exportId", "reportId", "status", "createdAt", "expiresAt", "rowCount", "downloadPath", "failureCode"]);
  const keys = Reflect.ownKeys(value);
  if (keys.some(key => typeof key !== "string" || !allowed.has(key) ||
      !Object.getOwnPropertyDescriptor(value, key)?.enumerable ||
      !Object.prototype.hasOwnProperty.call(Object.getOwnPropertyDescriptor(value, key), "value"))) {
    throw new TypeError("Report export response contains unsupported or accessor-backed fields.");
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
    if (typeof failureCode !== "string" || !FAILURE_CODE.test(failureCode)) {
      throw new TypeError("A failed report export requires a failure code.");
    }
  } else if (failureCode !== undefined && failureCode !== null) {
    throw new TypeError("A failure code is only valid for a failed report export.");
  }
  return Object.freeze({ exportId, reportId, status, createdAt, expiresAt, rowCount,
    ...(status === "READY" ? { downloadPath } : {}),
    ...(status === "FAILED" ? { failureCode } : {}) });
}
