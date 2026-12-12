function isSchemeBand(value) {
  return !!value && typeof value === "object" && !Array.isArray(value) &&
    Object.keys(value).length === 3 &&
    typeof value.grade === "string" && value.grade.trim().length > 0 && value.grade.length <= 16 &&
    typeof value.minimumPercentage === "number" && Number.isFinite(value.minimumPercentage) &&
    value.minimumPercentage >= 0 && value.minimumPercentage <= 100 &&
    typeof value.gradePoint === "number" && Number.isFinite(value.gradePoint) &&
    value.gradePoint >= 0 && value.gradePoint <= 10;
}

function isScheme(value) {
  if (!value || typeof value !== "object" || Array.isArray(value) ||
      Object.keys(value).some(key => !["gradingSchemeId", "version", "name", "bands"].includes(key)) ||
      typeof value.gradingSchemeId !== "string" || !value.gradingSchemeId.trim() ||
      !Number.isSafeInteger(value.version) || value.version < 1 ||
      typeof value.name !== "string" || !value.name.trim() || value.name.length > 120 ||
      !Array.isArray(value.bands) || value.bands.length < 2 || value.bands.length > 20 ||
      !value.bands.every(isSchemeBand) || value.bands[0].minimumPercentage !== 0 ||
      new Set(value.bands.map(band => band.grade)).size !== value.bands.length) return false;
  return value.bands.every((band, index) => index === 0 || band.minimumPercentage > value.bands[index - 1].minimumPercentage);
}

function mappedBand(scheme, percentage) {
  return scheme.bands.reduce((selected, candidate) =>
    candidate.minimumPercentage <= percentage ? candidate : selected, undefined);
}

export function isCourseResults(value, expectedOffering) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const result = value;
  if (Object.keys(result).some(key => !["courseOfferingId", "assessmentCount", "assessmentIds", "gradingScheme", "items", "limit"].includes(key)) ||
      result.courseOfferingId !== expectedOffering || !Number.isSafeInteger(result.assessmentCount) ||
      !Array.isArray(result.assessmentIds) || result.assessmentIds.length !== result.assessmentCount ||
      result.assessmentCount < 1 || result.assessmentCount > 100 ||
      (result.gradingScheme !== null && !isScheme(result.gradingScheme)) ||
      result.limit !== 200 || !Array.isArray(result.items) || result.items.length > 200) return false;
  if (result.assessmentIds.some(id => typeof id !== "string" || !id.trim()) ||
      new Set(result.assessmentIds).size !== result.assessmentIds.length) return false;
  const enrollmentIds = new Set();
  return result.items.every(item => {
    if (!item || typeof item !== "object" || Array.isArray(item) ||
        Object.keys(item).some(key => !["enrollmentId", "weightedPercentage", "grade", "gradePoint"].includes(key)) ||
        typeof item.enrollmentId !== "string" || !item.enrollmentId.trim() || enrollmentIds.has(item.enrollmentId) ||
        typeof item.weightedPercentage !== "number" || !Number.isFinite(item.weightedPercentage) ||
        item.weightedPercentage < 0 || item.weightedPercentage > 100) return false;
    enrollmentIds.add(item.enrollmentId);
    if (result.gradingScheme === null) {
      return !Object.prototype.hasOwnProperty.call(item, "grade") &&
        !Object.prototype.hasOwnProperty.call(item, "gradePoint");
    }
    const expectedBand = mappedBand(result.gradingScheme, item.weightedPercentage);
    return !!expectedBand && item.grade === expectedBand.grade && item.gradePoint === expectedBand.gradePoint;
  });
}
