const MAX_ID_LENGTH = 192;
const FIELDS = new Set(["courseId", "activityId", "version", "progressPercent", "completedAt", "mutationId"]);
export class OfflineConflictError extends Error {
  constructor(message) { super(message); this.name = "OfflineConflictError"; }
}
function identifier(value) {
  return typeof value === "string" && value.length > 0 && value.length <= MAX_ID_LENGTH &&
    value === value.trim() && /^[A-Za-z0-9][A-Za-z0-9._:-]*$/.test(value);
}
function timestamp(value) {
  return value === null || (typeof value === "string" &&
    Number.isFinite(Date.parse(value)) && new Date(value).toISOString() === value);
}
export function normalizeCourseProgressSnapshot(value) {
  if (!value || typeof value !== "object" || Array.isArray(value) ||
      (Object.getPrototypeOf(value) !== Object.prototype && Object.getPrototypeOf(value) !== null)) {
    throw new OfflineConflictError("Conflict snapshots must be plain data objects.");
  }
  const keys = Reflect.ownKeys(value);
  if (keys.some(key => typeof key !== "string" || !FIELDS.has(key))) {
    throw new OfflineConflictError("Conflict snapshot contains fields outside the course-progress contract.");
  }
  const result = Object.create(null);
  for (const key of keys) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!descriptor || !descriptor.enumerable || !Object.prototype.hasOwnProperty.call(descriptor, "value")) {
      throw new OfflineConflictError("Conflict snapshots must contain own enumerable data properties.");
    }
    result[key] = descriptor.value;
  }
  if (!identifier(result.courseId) || !identifier(result.activityId) ||
      !identifier(result.version) || !Number.isInteger(result.progressPercent) ||
      result.progressPercent < 0 || result.progressPercent > 100 ||
      !timestamp(result.completedAt) ||
      (result.mutationId !== undefined && !identifier(result.mutationId))) {
    throw new OfflineConflictError("Course-progress conflict snapshot is invalid.");
  }
  if ((result.progressPercent === 100) !== (result.completedAt !== null)) {
    throw new OfflineConflictError("Completion timestamps must agree with 100-percent completion.");
  }
  return Object.freeze(result);
}
export function resolveCourseProgressConflict(localValue, serverValue) {
  const local = normalizeCourseProgressSnapshot(localValue);
  const server = normalizeCourseProgressSnapshot(serverValue);
  if (local.courseId !== server.courseId || local.activityId !== server.activityId) {
    return Object.freeze({ decision: "manual-review", reason: "resource-identity-mismatch" });
  }
  if (local.version !== server.version) {
    return Object.freeze({ decision: "manual-review", reason: "course-version-changed" });
  }
  if (local.progressPercent === server.progressPercent) {
    if (local.completedAt === server.completedAt) {
      return Object.freeze({ decision: "converged", reason: "identical-progress-state" });
    }
    if (local.completedAt === null && server.completedAt !== null) {
      return Object.freeze({ decision: "server-wins", reason: "server-completion-authoritative" });
    }
    if (server.completedAt === null && local.completedAt !== null) {
      return Object.freeze({ decision: "retry-local", reason: "preserve-local-completion", payload: Object.freeze({
        courseId: local.courseId, activityId: local.activityId, version: local.version,
        progressPercent: local.progressPercent, completedAt: local.completedAt
      }) });
    }
    return Object.freeze({ decision: "manual-review", reason: "completion-time-disagreement" });
  }
  if (server.progressPercent > local.progressPercent) {
    return Object.freeze({ decision: "server-wins", reason: "server-progress-is-ahead" });
  }
  return Object.freeze({ decision: "retry-local", reason: "monotonic-progress-advance", payload: Object.freeze({
    courseId: local.courseId, activityId: local.activityId, version: local.version,
    progressPercent: local.progressPercent, completedAt: local.completedAt
  }) });
}
export const offlineConflictPolicy = Object.freeze({
  domain: "course-progress",
  strategy: "monotonic-progress-with-version-fencing",
  neverDecrementProgress: true,
  changedCourseVersionRequiresManualReview: true,
  ambiguousCompletionRequiresManualReview: true,
  automaticLastWriteWins: false
});
