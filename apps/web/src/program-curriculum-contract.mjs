const ID = value => typeof value === "string" && /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(value);
const ISO = value => typeof value === "string" && Number.isFinite(Date.parse(value)) && new Date(value).toISOString() === value;
const PROGRAM_STATUSES = new Set(["draft", "active", "archived"]);
const CURRICULUM_STATUSES = new Set(["draft", "published", "retired"]);
const AWARD_LEVELS = new Set(["certificate", "diploma", "associate", "bachelor", "master", "doctorate", "other"]);
const COMMON_PROGRAM_KEYS = ["_id", "tenantId", "code", "name", "departmentId", "awardLevel", "durationTerms", "status", "version", "curriculumGuardRevision", "createdBy", "updatedBy", "createdAt", "updatedAt"];
const COMMON_CURRICULUM_KEYS = ["_id", "tenantId", "programId", "version", "name", "calendarId", "termCode", "effectiveTermId", "requirements", "totalCredits", "status", "createdBy", "updatedBy", "createdAt", "updatedAt", "publishedAt", "publishedBy", "retiredAt", "retiredBy", "retirementReason"];

export function isAcademicProgram(value) {
  return !!value && typeof value === "object" && !Array.isArray(value) &&
    Object.keys(value).every(key => COMMON_PROGRAM_KEYS.includes(key)) &&
    COMMON_PROGRAM_KEYS.every(key => Object.prototype.hasOwnProperty.call(value, key)) &&
    ID(value._id) && ID(value.tenantId) &&
    typeof value.code === "string" && /^[A-Z0-9][A-Z0-9_-]{1,63}$/.test(value.code) &&
    typeof value.name === "string" && value.name.trim().length >= 2 && value.name.length <= 160 &&
    ID(value.departmentId) && AWARD_LEVELS.has(value.awardLevel) &&
    Number.isInteger(value.durationTerms) && value.durationTerms >= 1 && value.durationTerms <= 24 &&
    PROGRAM_STATUSES.has(value.status) && Number.isInteger(value.version) && value.version >= 1 &&
    Number.isInteger(value.curriculumGuardRevision) && value.curriculumGuardRevision >= 0 &&
    ID(value.createdBy) && ID(value.updatedBy) && ISO(value.createdAt) && ISO(value.updatedAt);
}

export function isAcademicProgramList(value) {
  return !!value && typeof value === "object" && !Array.isArray(value) &&
    Array.isArray(value.items) && value.items.length <= 100 &&
    Number.isInteger(value.limit) && value.limit >= 1 && value.limit <= 100 &&
    value.items.every(isAcademicProgram) &&
    new Set(value.items.map(item => item._id)).size === value.items.length;
}

export function isAcademicCurriculum(value, expectedProgramId) {
  if (!value || typeof value !== "object" || Array.isArray(value) ||
      Object.keys(value).some(key => !COMMON_CURRICULUM_KEYS.includes(key)) ||
      COMMON_CURRICULUM_KEYS.filter(key => !["publishedAt", "publishedBy", "retiredAt", "retiredBy", "retirementReason"].includes(key))
        .some(key => !Object.prototype.hasOwnProperty.call(value, key))) return false;
  if (!ID(value._id) || !ID(value.tenantId) || value.programId !== expectedProgramId ||
      !Number.isInteger(value.version) || value.version < 1 ||
      typeof value.name !== "string" || value.name.trim().length < 2 || value.name.length > 160 ||
      !ID(value.calendarId) || typeof value.termCode !== "string" || !/^[A-Z0-9_-]{1,24}$/.test(value.termCode) ||
      typeof value.effectiveTermId !== "string" || value.effectiveTermId !== value.calendarId + ":" + value.termCode ||
      !Array.isArray(value.requirements) || value.requirements.length < 1 || value.requirements.length > 100 ||
      typeof value.totalCredits !== "number" || !Number.isFinite(value.totalCredits) || value.totalCredits <= 0 || value.totalCredits > 6000 ||
      !CURRICULUM_STATUSES.has(value.status) || !ID(value.createdBy) || !ID(value.updatedBy) ||
      !ISO(value.createdAt) || !ISO(value.updatedAt)) return false;
  const courses = new Set();
  let total = 0;
  for (const item of value.requirements) {
    if (!item || typeof item !== "object" || Array.isArray(item) ||
        Object.keys(item).some(key => !["courseId", "courseCode", "courseTitle", "credits", "requirementType", "termSequence"].includes(key)) ||
        !ID(item.courseId) || courses.has(item.courseId) ||
        typeof item.courseCode !== "string" || !/^[A-Z0-9][A-Z0-9_-]{1,63}$/.test(item.courseCode) ||
        typeof item.courseTitle !== "string" || item.courseTitle.trim().length < 2 ||
        typeof item.credits !== "number" || !Number.isFinite(item.credits) || item.credits <= 0 || item.credits > 60 ||
        !["required", "elective"].includes(item.requirementType) ||
        !Number.isInteger(item.termSequence) || item.termSequence < 1 || item.termSequence > 24) return false;
    courses.add(item.courseId);
    total += item.credits;
  }
  if (Math.abs(total - value.totalCredits) > 0.000001) return false;
  if (value.status === "published" && (!ISO(value.publishedAt) || !ID(value.publishedBy))) return false;
  if (value.status === "retired" && (!ISO(value.retiredAt) || !ID(value.retiredBy) ||
      typeof value.retirementReason !== "string" || value.retirementReason.trim().length < 5)) return false;
  return true;
}

export function isAcademicCurriculumList(value, expectedProgramId) {
  return !!value && typeof value === "object" && !Array.isArray(value) &&
    value.programId === expectedProgramId && Array.isArray(value.items) && value.items.length <= 100 &&
    Number.isInteger(value.limit) && value.limit >= 1 && value.limit <= 100 &&
    value.items.every(item => isAcademicCurriculum(item, expectedProgramId)) &&
    new Set(value.items.map(item => item._id)).size === value.items.length &&
    new Set(value.items.map(item => item.version)).size === value.items.length;
}
