export function isCourseResults(value, expectedOffering) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const result = value;
  if (Object.keys(result).some(key => !["courseOfferingId", "assessmentCount", "assessmentIds", "gradingScheme", "items", "limit"].includes(key)) ||
      result.courseOfferingId !== expectedOffering || !Number.isSafeInteger(result.assessmentCount) ||
      !Array.isArray(result.assessmentIds) || result.assessmentIds.length !== result.assessmentCount ||
      result.assessmentCount < 1 || result.assessmentCount > 100 || result.gradingScheme !== null ||
      result.limit !== 200 || !Array.isArray(result.items) || result.items.length > 200) return false;
  if (result.assessmentIds.some(id => typeof id !== "string" || !id.trim()) ||
      new Set(result.assessmentIds).size !== result.assessmentIds.length) return false;
  const enrollmentIds = new Set();
  return result.items.every(item => {
    if (!item || typeof item !== "object" || Array.isArray(item) ||
        Object.keys(item).some(key => !["enrollmentId", "weightedPercentage"].includes(key)) ||
        typeof item.enrollmentId !== "string" || !item.enrollmentId.trim() || enrollmentIds.has(item.enrollmentId) ||
        typeof item.weightedPercentage !== "number" || !Number.isFinite(item.weightedPercentage) ||
        item.weightedPercentage < 0 || item.weightedPercentage > 100) return false;
    enrollmentIds.add(item.enrollmentId);
    return true;
  });
}
