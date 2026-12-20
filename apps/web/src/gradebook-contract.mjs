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

export function isAssessmentEntryList(value, offeringId, assessmentId) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const page = value;
  if (Object.keys(page).some(key => !["courseOfferingId", "assessmentId", "maxScore", "items", "limit"].includes(key)) ||
      page.courseOfferingId !== offeringId || page.assessmentId !== assessmentId ||
      typeof page.maxScore !== "number" || !Number.isFinite(page.maxScore) || page.maxScore <= 0 ||
      !Array.isArray(page.items) || page.items.length > 200 ||
      !Number.isInteger(page.limit) || page.limit !== 200) return false;
  const ids = new Set();
  return page.items.every(raw => {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return false;
    const item = raw;
    if (typeof item.enrollmentId !== "string" ||
        !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(item.enrollmentId) ||
        ids.has(item.enrollmentId) ||
        !Number.isSafeInteger(item.revision) || item.revision < 0 ||
        !["empty", "draft"].includes(item.status)) return false;
    if (item.status === "empty" && (item.score !== null || item.revision !== 0 || item.updatedAt !== undefined)) return false;
    if (item.status === "draft" && (typeof item.score !== "number" || !Number.isFinite(item.score) ||
        item.score < 0 || item.score > page.maxScore || item.revision < 1 ||
        typeof item.updatedAt !== "string" || !Number.isFinite(Date.parse(item.updatedAt)))) return false;
    if (Object.keys(item).some(key => !["enrollmentId", "score", "revision", "status", "updatedAt"].includes(key))) return false;
    ids.add(item.enrollmentId);
    return true;
  });
}

export function isSavedScoreEntry(value, offeringId, assessmentId, enrollmentId, maxScore) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  if (Object.keys(value).some(key => !["entryId", "courseOfferingId", "assessmentId", "enrollmentId", "score", "status", "revision", "updatedAt"].includes(key))) return false;
  return value.courseOfferingId === offeringId &&
    value.assessmentId === assessmentId &&
    value.enrollmentId === enrollmentId &&
    typeof value.entryId === "string" && /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(value.entryId) &&
    typeof value.score === "number" && Number.isFinite(value.score) &&
    value.score >= 0 && value.score <= maxScore &&
    value.status === "draft" &&
    Number.isSafeInteger(value.revision) && value.revision >= 1 &&
    typeof value.updatedAt === "string" && Number.isFinite(Date.parse(value.updatedAt));
}


export function isModerationHistoryList(value, offeringId, assessmentId) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const page = value;
  if (Object.keys(page).some(key => !["items", "limit"].includes(key)) ||
      !Array.isArray(page.items) || page.items.length > 100 ||
      !Number.isInteger(page.limit) || page.limit !== 100) return false;
  return page.items.every(raw => {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return false;
    const item = raw;
    return Object.keys(item).every(key => ["_id", "courseOfferingId", "assessmentId", "decision", "fromStatus", "toStatus", "actorSubjectId", "submittedBy", "note", "createdAt"].includes(key)) &&
      typeof item._id === "string" && item._id.length > 0 && item._id.length <= 128 &&
      item.courseOfferingId === offeringId && item.assessmentId === assessmentId &&
      ["approved", "returned", "reopened"].includes(item.decision) &&
      ["submitted", "rejected"].includes(item.fromStatus) &&
      ["approved", "rejected", "open"].includes(item.toStatus) &&
      typeof item.actorSubjectId === "string" && item.actorSubjectId.length > 0 && item.actorSubjectId.length <= 128 &&
      typeof item.submittedBy === "string" && item.submittedBy.length > 0 && item.submittedBy.length <= 128 &&
      (item.note === undefined || (typeof item.note === "string" && item.note.length <= 2000)) &&
      typeof item.createdAt === "string" && Number.isFinite(Date.parse(item.createdAt));
  });
}

export function isAssessmentOpenResult(value, assessmentId) {
  return !!value && typeof value === "object" && !Array.isArray(value) &&
    Object.keys(value).length === 2 &&
    Object.keys(value).every(key => key === "assessmentId" || key === "status") &&
    value.assessmentId === assessmentId && value.status === "open";
}


export function isAssessmentMutationResult(value, offeringId, expected) {
  if (!isAssessmentList({ items: [value], limit: 1 }, offeringId)) return false;
  return !!expected && typeof expected === "object" && !Array.isArray(expected) &&
    value.status === "draft" &&
    Object.entries(expected).every(([key, expectedValue]) => Object.is(value[key], expectedValue));
}

export function isGradebookScoreHistoryList(value, offeringId, assessmentId, enrollmentId) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const page = value;
  if (Object.keys(page).some(key => !["items", "limit"].includes(key)) || !Array.isArray(page.items) ||
      page.items.length > 100 || !Number.isInteger(page.limit) || page.limit !== 100) return false;
  let previousRevision = 0;
  return page.items.every(raw => {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return false;
    const item = raw;
    const valid = Object.keys(item).every(key => ["_id", "courseOfferingId", "assessmentId", "enrollmentId", "scoreEntryId", "revision", "previousScore", "score", "actorSubjectId", "occurredAt"].includes(key)) &&
      typeof item._id === "string" && item._id.length > 0 && item._id.length <= 128 &&
      item.courseOfferingId === offeringId && item.assessmentId === assessmentId && item.enrollmentId === enrollmentId &&
      typeof item.scoreEntryId === "string" && item.scoreEntryId.length > 0 && item.scoreEntryId.length <= 128 &&
      Number.isSafeInteger(item.revision) && item.revision > previousRevision &&
      (item.previousScore === null || (typeof item.previousScore === "number" && Number.isFinite(item.previousScore) && item.previousScore >= 0)) &&
      typeof item.score === "number" && Number.isFinite(item.score) && item.score >= 0 &&
      typeof item.actorSubjectId === "string" && item.actorSubjectId.length > 0 && item.actorSubjectId.length <= 128 &&
      typeof item.occurredAt === "string" && Number.isFinite(Date.parse(item.occurredAt));
    if (valid) previousRevision = item.revision;
    return valid;
  });
}


export function isScoreHistoryList(value, offeringId, assessmentId, enrollmentId) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const page = value;
  if (Object.keys(page).some(key => !["items", "limit"].includes(key)) ||
      !Array.isArray(page.items) || page.items.length > 100 ||
      !Number.isInteger(page.limit) || page.limit !== 100) return false;
  let previousRevision = 0;
  return page.items.every(raw => {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return false;
    const item = raw;
    const valid = Object.keys(item).every(key => ["_id", "courseOfferingId", "assessmentId", "enrollmentId", "scoreEntryId", "revision", "previousScore", "score", "actorSubjectId", "occurredAt"].includes(key)) &&
      typeof item._id === "string" && item._id.length > 0 && item._id.length <= 128 &&
      item.courseOfferingId === offeringId && item.assessmentId === assessmentId && item.enrollmentId === enrollmentId &&
      typeof item.scoreEntryId === "string" && item.scoreEntryId.length > 0 && item.scoreEntryId.length <= 128 &&
      Number.isSafeInteger(item.revision) && item.revision > previousRevision &&
      (item.previousScore === null || (typeof item.previousScore === "number" && Number.isFinite(item.previousScore) && item.previousScore >= 0)) &&
      typeof item.score === "number" && Number.isFinite(item.score) && item.score >= 0 &&
      typeof item.actorSubjectId === "string" && item.actorSubjectId.length > 0 && item.actorSubjectId.length <= 128 &&
      typeof item.occurredAt === "string" && Number.isFinite(Date.parse(item.occurredAt));
    if (valid) previousRevision = item.revision;
    return valid;
  });
}
