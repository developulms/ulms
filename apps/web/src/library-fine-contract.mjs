const IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const CURRENCY = /^[A-Z]{3}$/;
const INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
const KEYS = ["schemaVersion","loanId","itemId","policyId","dueAt","assessedAt","overdueDays","gracePeriodDays","dailyRateMinor","amountMinor","currency","status"];

function record(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value) &&
    (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);
}
function instant(value) {
  if (typeof value !== "string" || !INSTANT.test(value)) return false;
  const time = Date.parse(value);
  return Number.isFinite(time) && new Date(time).toISOString() === value;
}

/** Validate an authoritative server-calculated fine. The browser never calculates or posts charges. */
export function isLibraryFineAssessment(value) {
  if (!record(value) || Object.keys(value).length !== KEYS.length || Object.keys(value).some(key => !KEYS.includes(key))) return false;
  if (value.schemaVersion !== 1 || value.status !== "assessed") return false;
  for (const key of ["loanId","itemId","policyId"]) {
    if (typeof value[key] !== "string" || !IDENTIFIER.test(value[key])) return false;
  }
  if (!instant(value.dueAt) || !instant(value.assessedAt) || Date.parse(value.assessedAt) < Date.parse(value.dueAt)) return false;
  if (!Number.isSafeInteger(value.overdueDays) || value.overdueDays < 0 ||
      !Number.isSafeInteger(value.gracePeriodDays) || value.gracePeriodDays < 0 || value.gracePeriodDays > 365 ||
      !Number.isSafeInteger(value.dailyRateMinor) || value.dailyRateMinor <= 0 ||
      !Number.isSafeInteger(value.amountMinor) || value.amountMinor < 0 ||
      typeof value.currency !== "string" || !CURRENCY.test(value.currency)) return false;
  const maximumUncapped = value.overdueDays * value.dailyRateMinor;
  if (!Number.isSafeInteger(maximumUncapped) || value.amountMinor > maximumUncapped) return false;
  const elapsedDays = Math.ceil((Date.parse(value.assessedAt) - Date.parse(value.dueAt)) / 86400000);
  return value.overdueDays === Math.max(0, elapsedDays - value.gracePeriodDays);
}
