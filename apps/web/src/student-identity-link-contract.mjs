const ID = value => typeof value === "string" && /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(value);
const ISO = value => typeof value === "string" && Number.isFinite(Date.parse(value)) && new Date(value).toISOString() === value;
const STATUSES = new Set(["ACTIVE", "INVALID", "UNLINKED", "STUDENT_RECORD_MISSING"]);

export function isOfferingStudentAccountLinkList(value, offeringId) {
  if (!value || typeof value !== "object" || Array.isArray(value) ||
      Object.keys(value).some(key => !["courseOfferingId", "items", "limit"].includes(key)) ||
      value.courseOfferingId !== offeringId ||
      !Array.isArray(value.items) || value.items.length > 200 ||
      value.limit !== 200) return false;
  const enrollmentIds = new Set();
  const studentIds = new Set();
  const subjectIds = new Set();
  return value.items.every(raw => {
    if (!raw || typeof raw !== "object" || Array.isArray(raw) ||
        Object.keys(raw).some(key => !["enrollmentId", "studentResourceId", "subjectId", "status", "linkedAt"].includes(key)) ||
        !ID(raw.enrollmentId) || enrollmentIds.has(raw.enrollmentId) ||
        !STATUSES.has(raw.status)) return false;
    enrollmentIds.add(raw.enrollmentId);
    if (raw.status === "STUDENT_RECORD_MISSING") {
      return raw.studentResourceId === null && raw.subjectId === null && raw.linkedAt === undefined;
    }
    if (!ID(raw.studentResourceId) || studentIds.has(raw.studentResourceId)) return false;
    studentIds.add(raw.studentResourceId);
    if (raw.status === "UNLINKED") return raw.subjectId === null && raw.linkedAt === undefined;
    if (!ID(raw.subjectId) || subjectIds.has(raw.subjectId) || !ISO(raw.linkedAt)) return false;
    subjectIds.add(raw.subjectId);
    return true;
  });
}

export function isStudentIdentityLinkMutation(value, studentResourceId, subjectId, status) {
  return !!value && typeof value === "object" && !Array.isArray(value) &&
    Object.keys(value).every(key => ["studentResourceId", "subjectId", "status", "linkedAt", "revokedAt", "revokedBy"].includes(key)) &&
    value.studentResourceId === studentResourceId && value.subjectId === subjectId &&
    value.status === status &&
    (status === "ACTIVE" ? ISO(value.linkedAt) : ISO(value.revokedAt) && ID(value.revokedBy));
}
