const SCHEME_STATUSES = new Set(["draft", "active", "retired"]);

export function isGradeBand(value) {
  return !!value && typeof value === "object" && !Array.isArray(value) &&
    Object.keys(value).length === 3 &&
    typeof value.grade === "string" && value.grade.trim().length > 0 && value.grade.length <= 16 &&
    typeof value.minimumPercentage === "number" && Number.isFinite(value.minimumPercentage) &&
    value.minimumPercentage >= 0 && value.minimumPercentage <= 100 &&
    typeof value.gradePoint === "number" && Number.isFinite(value.gradePoint) &&
    value.gradePoint >= 0 && value.gradePoint <= 10;
}

export function isGradingScheme(value, expectedOffering) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const item = value;
  return Object.keys(item).every(key => [
    "gradingSchemeId", "courseOfferingId", "version", "name", "bands", "status",
    "createdAt", "updatedAt", "activatedAt", "retiredAt"
  ].includes(key)) &&
    typeof item.gradingSchemeId === "string" && item.gradingSchemeId.trim().length > 0 &&
    item.courseOfferingId === expectedOffering &&
    Number.isSafeInteger(item.version) && item.version > 0 &&
    typeof item.name === "string" && item.name.trim().length > 0 && item.name.length <= 120 &&
    Array.isArray(item.bands) && item.bands.length >= 2 && item.bands.length <= 20 &&
    item.bands.every(isGradeBand) &&
    item.bands[0].minimumPercentage === 0 &&
    item.bands.every((band, index) => index === 0 || band.minimumPercentage > item.bands[index - 1].minimumPercentage) &&
    new Set(item.bands.map(band => band.grade)).size === item.bands.length &&
    SCHEME_STATUSES.has(item.status) &&
    typeof item.createdAt === "string" && Number.isFinite(Date.parse(item.createdAt)) &&
    typeof item.updatedAt === "string" && Number.isFinite(Date.parse(item.updatedAt)) &&
    (item.activatedAt === undefined || (typeof item.activatedAt === "string" && Number.isFinite(Date.parse(item.activatedAt)))) &&
    (item.retiredAt === undefined || (typeof item.retiredAt === "string" && Number.isFinite(Date.parse(item.retiredAt))));
}

export function isGradingSchemeList(value, expectedOffering) {
  if (!value || typeof value !== "object" || Array.isArray(value) ||
      Object.keys(value).some(key => !["items", "limit"].includes(key)) ||
      !Array.isArray(value.items) || value.items.length > 100 ||
      value.limit !== 100) return false;
  const ids = new Set();
  const versions = new Set();
  let active = 0;
  for (const item of value.items) {
    if (!isGradingScheme(item, expectedOffering) || ids.has(item.gradingSchemeId) || versions.has(item.version)) return false;
    ids.add(item.gradingSchemeId);
    versions.add(item.version);
    if (item.status === "active") active += 1;
  }
  return active <= 1;
}


export function isGradingSchemeLifecycleResult(value, offeringId, gradingSchemeId, status) {
  const timestampKey = status === "active" ? "activatedAt" : status === "retired" ? "retiredAt" : "";
  return !!timestampKey && !!value && typeof value === "object" && !Array.isArray(value) &&
    Object.keys(value).length === 4 &&
    Object.keys(value).every(key => ["gradingSchemeId", "courseOfferingId", "status", timestampKey].includes(key)) &&
    value.gradingSchemeId === gradingSchemeId && value.courseOfferingId === offeringId &&
    value.status === status && typeof value[timestampKey] === "string" &&
    Number.isFinite(Date.parse(value[timestampKey])) && new Date(value[timestampKey]).toISOString() === value[timestampKey];
}
