function validScheme(scheme) {
  return Boolean(scheme && typeof scheme === "object" && !Array.isArray(scheme) &&
    Object.keys(scheme).every(key => ["gradingSchemeId", "version", "name", "bands"].includes(key)) &&
    typeof scheme.gradingSchemeId === "string" && scheme.gradingSchemeId.trim() &&
    Number.isSafeInteger(scheme.version) && scheme.version > 0 &&
    typeof scheme.name === "string" && scheme.name.trim() &&
    Array.isArray(scheme.bands) && scheme.bands.length >= 2 && scheme.bands.length <= 20 &&
    scheme.bands.every((band, index) => band && typeof band === "object" && !Array.isArray(band) &&
      Object.keys(band).every(key => ["grade", "minimumPercentage", "gradePoint"].includes(key)) &&
      typeof band.grade === "string" && band.grade.trim() &&
      !scheme.bands.slice(0, index).some(previous => previous.grade === band.grade) &&
      typeof band.minimumPercentage === "number" && Number.isFinite(band.minimumPercentage) &&
      band.minimumPercentage >= 0 && band.minimumPercentage <= 100 &&
      typeof band.gradePoint === "number" && Number.isFinite(band.gradePoint) &&
      band.gradePoint >= 0 && band.gradePoint <= 10 &&
      (index === 0 ? band.minimumPercentage === 0 : band.minimumPercentage > scheme.bands[index - 1].minimumPercentage)));
}

export function isCourseResults(value, expectedOffering) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const result = value;
  if (Object.keys(result).some(key => !["courseOfferingId", "assessmentCount", "assessmentIds", "gradingScheme", "items", "limit"].includes(key)) ||
      result.courseOfferingId !== expectedOffering || !Number.isSafeInteger(result.assessmentCount) ||
      !Array.isArray(result.assessmentIds) || result.assessmentIds.length !== result.assessmentCount ||
      result.assessmentCount < 1 || result.assessmentCount > 100 ||
      (result.gradingScheme !== null && !validScheme(result.gradingScheme)) ||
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
    const hasGrade = typeof item.grade === "string" && item.grade.trim() &&
      typeof item.gradePoint === "number" && Number.isFinite(item.gradePoint) && item.gradePoint >= 0 && item.gradePoint <= 10;
    if (result.gradingScheme === null) {
      if (item.grade !== undefined || item.gradePoint !== undefined) return false;
    } else {
      if (!hasGrade) return false;
      const expectedBand = result.gradingScheme.bands
        .filter(band => band.minimumPercentage <= item.weightedPercentage)
        .at(-1);
      if (!expectedBand || item.grade !== expectedBand.grade || item.gradePoint !== expectedBand.gradePoint) return false;
    }
    enrollmentIds.add(item.enrollmentId);
    return true;
  });
}
