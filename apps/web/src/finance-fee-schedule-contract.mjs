const identifier = /^[A-Za-z0-9][A-Za-z0-9._:@/-]{0,127}$/;
const isoDate = value => {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(value + "T00:00:00.000Z");
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
};
const timestamp = value => typeof value === "string" && Number.isFinite(Date.parse(value));

export function isFinanceFeeSchedule(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const row = value;
  if (typeof row.scheduleId !== "string" || !identifier.test(row.scheduleId) ||
      typeof row.tenantId !== "string" || !identifier.test(row.tenantId) ||
      typeof row.programId !== "string" || !identifier.test(row.programId) ||
      (row.cohortId !== null && (typeof row.cohortId !== "string" || !identifier.test(row.cohortId))) ||
      typeof row.termId !== "string" || !identifier.test(row.termId) ||
      typeof row.currency !== "string" || !/^[A-Z]{3}$/.test(row.currency) ||
      !isoDate(row.effectiveFrom) ||
      (row.effectiveTo !== null && (!isoDate(row.effectiveTo) || row.effectiveTo < row.effectiveFrom)) ||
      typeof row.createdBy !== "string" || !row.createdBy.trim() ||
      !Number.isSafeInteger(row.version) || row.version < 1 ||
      !["draft", "published", "retired"].includes(row.status) ||
      !Number.isSafeInteger(row.totalMinor) || row.totalMinor < 0 ||
      !timestamp(row.createdAt) || !timestamp(row.updatedAt) ||
      !Array.isArray(row.lines) || row.lines.length < 1 || row.lines.length > 100) return false;

  const codes = new Set();
  let total = 0;
  for (const line of row.lines) {
    if (!line || typeof line !== "object" || Array.isArray(line) ||
        typeof line.code !== "string" || !identifier.test(line.code) || codes.has(line.code) ||
        typeof line.description !== "string" || !line.description.trim() ||
        !Number.isSafeInteger(line.amountMinor) || line.amountMinor < 0 ||
        !Number.isSafeInteger(line.dueOffsetDays) || line.dueOffsetDays < 0 || line.dueOffsetDays > 3650 ||
        typeof line.refundable !== "boolean") return false;
    codes.add(line.code);
    total += line.amountMinor;
    if (!Number.isSafeInteger(total)) return false;
  }
  if (total !== row.totalMinor) return false;
  if (row.status === "published" && (!timestamp(row.publishedAt) || typeof row.publishedBy !== "string" || !row.publishedBy.trim())) return false;
  if (row.status === "retired" && (!timestamp(row.retiredAt) || typeof row.retiredBy !== "string" || !row.retiredBy.trim())) return false;
  return true;
}
