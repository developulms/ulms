export function isCourseResults(value, expectedOffering) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const result = value;
  if (Object.keys(result).some(key => !["courseOfferingId", "assessmentCount", "assessmentIds", "gradingScheme", "items", "limit"].includes(key)) ||
      result.courseOfferingId !== expectedOffering || !Number.isSafeInteger(result.assessmentCount) ||
      !Array.isArray(result.assessmentIds) || result.assessmentIds.length !== result.assessmentCount ||
      result.assessmentCount < 1 || result.assessmentCount > 100 || (result.gradingScheme !== null && (!result.gradingScheme || typeof result.gradingScheme !== "object" || Array.isArray(result.gradingScheme) ||\n        Object.keys(result.gradingScheme).some(key => !["gradingSchemeId", "version", "name"].includes(key)) ||\n        typeof result.gradingScheme.gradingSchemeId !== "string" || !result.gradingScheme.gradingSchemeId.trim() ||\n        !Number.isSafeInteger(result.gradingScheme.version) || result.gradingScheme.version < 1 ||\n        typeof result.gradingScheme.name !== "string" || !result.gradingScheme.name.trim())) ||
      result.limit !== 200 || !Array.isArray(result.items) || result.items.length > 200) return false;
  if (result.assessmentIds.some(id => typeof id !== "string" || !id.trim()) ||
      new Set(result.assessmentIds).size !== result.assessmentIds.length) return false;
  const enrollmentIds = new Set();
  return result.items.every(item => {
    if (!item || typeof item !== "object" || Array.isArray(item) ||
        Object.keys(item).some(key => !["enrollmentId", "weightedPercentage", "grade", "gradePoint"].includes(key)) ||
        typeof item.enrollmentId !== "string" || !item.enrollmentId.trim() || enrollmentIds.has(item.enrollmentId) ||
        typeof item.weightedPercentage !== "number" || !Number.isFinite(item.weightedPercentage) ||
        item.weightedPercentage < 0 || item.weightedPercentage > 100 ||\n        (result.gradingScheme === null && (item.grade !== undefined || item.gradePoint !== undefined)) ||\n        (result.gradingScheme !== null && (typeof item.grade !== "string" || !item.grade.trim() || item.grade.length > 16 ||\n          typeof item.gradePoint !== "number" || !Number.isFinite(item.gradePoint) || item.gradePoint < 0 || item.gradePoint > 10))) return false;
    enrollmentIds.add(item.enrollmentId);
    return true;
  });
}
