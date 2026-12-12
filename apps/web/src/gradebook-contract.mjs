const ASSESSMENT_STATUSES = new Set(["draft", "open", "submitted", "approved", "rejected", "published"]);

export function isAssessmentList(value, offeringId) {
  if (!value || typeof value !== "object") return false;
  const page = value;
  if (!Array.isArray(page.items) || page.items.length > 100 ||
      typeof page.limit !== "number" || !Number.isInteger(page.limit) ||
      page.limit < page.items.length || page.limit > 100) return false;
  const ids = new Set();
  return page.items.every(raw => {
    if (!raw || typeof raw !== "object") return false;
    const item = raw;
    if (typeof item._id !== "string" || !item._id.trim() || item._id.length > 128 ||
        ids.has(item._id) || typeof item.courseOfferingId !== "string" ||
        item.courseOfferingId !== offeringId ||
        typeof item.name !== "string" || !item.name.trim() || item.name.length > 160 ||
        (item.description !== undefined && (typeof item.description !== "string" || item.description.length > 2000)) ||
        typeof item.maxScore !== "number" || !Number.isFinite(item.maxScore) || item.maxScore <= 0 ||
        typeof item.weightPercentage !== "number" || !Number.isFinite(item.weightPercentage) ||
        item.weightPercentage < 0 || item.weightPercentage > 100 ||
        (item.dueAt !== undefined && (typeof item.dueAt !== "string" || !Number.isFinite(Date.parse(item.dueAt)))) ||
        typeof item.status !== "string" || !ASSESSMENT_STATUSES.has(item.status) ||
        typeof item.createdAt !== "string" || !Number.isFinite(Date.parse(item.createdAt)) ||
        typeof item.updatedAt !== "string" || !Number.isFinite(Date.parse(item.updatedAt))) return false;
    ids.add(item._id);
    return true;
  });
}

export function isCourseOfferingList(value) {
  if (!value || typeof value !== "object") return false;
  const page = value;
  if (!Array.isArray(page.items) || page.items.length > 100 ||
      typeof page.limit !== "number" || !Number.isInteger(page.limit) ||
      page.limit < page.items.length || page.limit > 100) return false;
  const ids = new Set();
  return page.items.every(raw => {
    if (!raw || typeof raw !== "object") return false;
    const item = raw;
    if (typeof item.courseOfferingId !== "string" || !item.courseOfferingId.trim() ||
        item.courseOfferingId.length > 128 || ids.has(item.courseOfferingId) ||
        (item.code !== undefined && (typeof item.code !== "string" || !item.code.trim() || item.code.length > 64)) ||
        (item.title !== undefined && (typeof item.title !== "string" || !item.title.trim() || item.title.length > 200))) return false;
    ids.add(item.courseOfferingId);
    return true;
  });
}

export function isEnrollmentRoster(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const page = value;
  if (!Array.isArray(page.items) || page.items.length > 200 ||
      !Number.isInteger(page.limit) || page.limit !== 200) return false;
  const ids = new Set();
  return page.items.every(raw => {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return false;
    const id = raw.enrollmentId;
    if (typeof id !== "string" || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(id) || ids.has(id) ||
        Object.keys(raw).some(key => key !== "enrollmentId")) return false;
    ids.add(id);
    return true;
  });
}

export function isEnrollmentIdentityProjection(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const page = value;
  if (!Array.isArray(page.items) || page.items.length > 200 ||
      !Number.isInteger(page.limit) || page.limit !== 200) return false;
  const ids = new Set();
  return page.items.every(raw => {
    if (!raw || typeof raw !== "object" || Array.isArray(raw) ||
        Object.keys(raw).some(key => key !== "enrollmentId" && key !== "student")) return false;
    const id = raw.enrollmentId;
    if (typeof id !== "string" || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(id) || ids.has(id)) return false;
    ids.add(id);
    if (raw.student === null) return true;
    const student = raw.student;
    return !!student && typeof student === "object" && !Array.isArray(student) &&
      Object.keys(student).length === 2 &&
      typeof student.studentResourceId === "string" &&
      /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(student.studentResourceId) &&
      typeof student.displayName === "string" &&
      student.displayName.trim().length > 0 && student.displayName.length <= 200;
  });
}
