function isBand(band, index, bands) {
  return Boolean(band && typeof band === "object" && !Array.isArray(band) &&
    Object.keys(band).every(key => ["grade", "minimumPercentage", "gradePoint"].includes(key)) &&
    typeof band.grade === "string" && band.grade.trim() &&
    typeof band.minimumPercentage === "number" && Number.isFinite(band.minimumPercentage) &&
    band.minimumPercentage >= 0 && band.minimumPercentage <= 100 &&
    typeof band.gradePoint === "number" && Number.isFinite(band.gradePoint) &&
    band.gradePoint >= 0 && band.gradePoint <= 10 &&
    (index === 0 ? band.minimumPercentage === 0 : band.minimumPercentage > bands[index - 1].minimumPercentage));
}

export function isGradingSchemeList(value, expectedOffering) {
  if (!value || typeof value !== "object" || Array.isArray(value) ||
      Object.keys(value).some(key => !["items", "limit"].includes(key)) ||
      value.limit !== 100 || !Array.isArray(value.items) || value.items.length > 100) return false;
  const ids = new Set();
  return value.items.every(item => {
    if (!item || typeof item !== "object" || Array.isArray(item) ||
        Object.keys(item).some(key => !["gradingSchemeId", "courseOfferingId", "version", "name", "bands", "status", "createdAt", "updatedAt", "activatedAt", "retiredAt"].includes(key)) ||
        typeof item.gradingSchemeId !== "string" || !item.gradingSchemeId.trim() || ids.has(item.gradingSchemeId) ||
        item.courseOfferingId !== expectedOffering || !Number.isSafeInteger(item.version) || item.version < 1 ||
        typeof item.name !== "string" || !item.name.trim() ||
        !["draft", "active", "retired"].includes(item.status) ||
        !Array.isArray(item.bands) || item.bands.length < 2 || item.bands.length > 20 ||
        !item.bands.every((band, index, bands) => isBand(band, index, bands)) ||
        typeof item.createdAt !== "string" || !Number.isFinite(Date.parse(item.createdAt)) ||
        typeof item.updatedAt !== "string" || !Number.isFinite(Date.parse(item.updatedAt)) ||
        (item.activatedAt !== undefined && !Number.isFinite(Date.parse(item.activatedAt))) ||
        (item.retiredAt !== undefined && !Number.isFinite(Date.parse(item.retiredAt)))) return false;
    ids.add(item.gradingSchemeId);
    return true;
  });
}

export function isGradingScheme(value, expectedOffering) {
  return isGradingSchemeList({ items: [value], limit: 100 }, expectedOffering);
}
