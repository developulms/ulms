export const LEARNING_ACTIVITY_TYPES = ["lesson", "reading", "video", "link", "resource"] as const;
export const LEARNING_ACTIVITY_COMPLETION_MODES = ["self_attested", "instructor_marked"] as const;
export type LearningActivityType = typeof LEARNING_ACTIVITY_TYPES[number];
export type LearningActivityCompletionMode = typeof LEARNING_ACTIVITY_COMPLETION_MODES[number];

export interface CreateLearningActivityInput {
  readonly activityId: string;
  readonly courseOfferingId: string;
  readonly authorSubjectId: string;
  readonly activityType: LearningActivityType;
  readonly title: string;
  readonly instructions: string;
  readonly completionMode: LearningActivityCompletionMode;
  readonly availableFrom?: string;
  readonly availableUntil?: string;
  readonly createdAt: string;
}
export type LearningActivityDraft = Readonly<CreateLearningActivityInput & {
  readonly schemaVersion: 1;
  readonly status: "draft";
}>;
export type LearningActivityCompletionState = "not_started" | "in_progress" | "completed";
export type LearningActivityCompletionDecision =
  | { readonly allowed: true; readonly action: "start" | "complete" | "unchanged"; readonly state: LearningActivityCompletionState }
  | { readonly allowed: false; readonly code: string };

const ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/;
const COMPLETION_STATES = new Set<LearningActivityCompletionState>(["not_started", "in_progress", "completed"]);
function plain(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}
function validInstant(value: unknown): value is string {
  if (typeof value !== "string" || !INSTANT.test(value)) return false;
  const time = Date.parse(value);
  const normalized = new Date(time).toISOString();
  return Number.isFinite(time) && (normalized === value || normalized.replace(".000Z", "Z") === value);
}
function validId(value: unknown): value is string {
  return typeof value === "string" && ID.test(value);
}
function boundedText(value: unknown, maximum: number): value is string {
  return typeof value === "string" && value.trim().length > 0 && value.length <= maximum &&
    !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value);
}

/** Create a validated immutable draft. Persistence and tenant/permission checks remain server responsibilities. */
export function createLearningActivityDraft(input: CreateLearningActivityInput): LearningActivityDraft {
  if (!plain(input)) throw new TypeError("Learning activity must be a plain object.");
  const allowed = new Set(["activityId", "courseOfferingId", "authorSubjectId", "activityType", "title",
    "instructions", "completionMode", "availableFrom", "availableUntil", "createdAt"]);
  if (Object.keys(input).some(key => !allowed.has(key))) throw new TypeError("Learning activity contains unsupported fields.");
  for (const field of ["activityId", "courseOfferingId", "authorSubjectId"] as const) {
    if (!validId(input[field])) throw new TypeError(field + " must be a valid identifier.");
  }
  if (!(LEARNING_ACTIVITY_TYPES as readonly unknown[]).includes(input.activityType)) throw new TypeError("Learning activity type is invalid.");
  if (!(LEARNING_ACTIVITY_COMPLETION_MODES as readonly unknown[]).includes(input.completionMode)) throw new TypeError("Completion mode is invalid.");
  if (!boundedText(input.title, 180) || /[<>]/.test(input.title)) throw new TypeError("Activity title must be plain text up to 180 characters.");
  if (!boundedText(input.instructions, 12000) || /<\s*\/?\s*(script|iframe|object|embed)\b/i.test(input.instructions)) {
    throw new TypeError("Activity instructions must be bounded plain text.");
  }
  if (!validInstant(input.createdAt)) throw new TypeError("Activity creation time must be a canonical UTC instant.");
  if (input.availableFrom !== undefined && !validInstant(input.availableFrom)) throw new TypeError("Availability start must be a canonical UTC instant.");
  if (input.availableUntil !== undefined && !validInstant(input.availableUntil)) throw new TypeError("Availability end must be a canonical UTC instant.");
  if (input.availableFrom && input.availableUntil && Date.parse(input.availableUntil) <= Date.parse(input.availableFrom)) {
    throw new TypeError("Availability end must be later than availability start.");
  }
  return Object.freeze({ schemaVersion: 1, ...input, title: input.title.trim(), instructions: input.instructions.trim(), status: "draft" });
}

export interface CompleteLearningActivityInput {
  readonly activityStatus: "draft" | "published" | "archived";
  readonly completionMode: LearningActivityCompletionMode;
  readonly currentState: LearningActivityCompletionState;
  readonly requestedState: "in_progress" | "completed";
  readonly actorRole: "student" | "instructor" | "course_admin";
  readonly activeEnrollment: boolean;
  readonly instructorAssigned: boolean;
  readonly hasManagePermission: boolean;
  readonly now: Date;
  readonly availableFrom?: Date;
  readonly availableUntil?: Date;
}
/**
 * Pure completion policy. Callers must derive role, enrolment, assignment and permissions
 * from trusted tenant-scoped records and persist allowed transitions transactionally.
 */
export function evaluateLearningActivityCompletion(input: CompleteLearningActivityInput): LearningActivityCompletionDecision {
  if (!plain(input) || !["draft", "published", "archived"].includes(input.activityStatus) ||
      !(LEARNING_ACTIVITY_COMPLETION_MODES as readonly unknown[]).includes(input.completionMode) ||
      !COMPLETION_STATES.has(input.currentState) || !["in_progress", "completed"].includes(input.requestedState) ||
      !["student", "instructor", "course_admin"].includes(input.actorRole) ||
      typeof input.activeEnrollment !== "boolean" || typeof input.instructorAssigned !== "boolean" ||
      typeof input.hasManagePermission !== "boolean" || !(input.now instanceof Date) || !Number.isFinite(input.now.getTime()) ||
      (input.availableFrom !== undefined && (!(input.availableFrom instanceof Date) || !Number.isFinite(input.availableFrom.getTime()))) ||
      (input.availableUntil !== undefined && (!(input.availableUntil instanceof Date) || !Number.isFinite(input.availableUntil.getTime()))) ||
      (input.availableFrom && input.availableUntil && input.availableUntil.getTime() <= input.availableFrom.getTime())) {
    return { allowed: false, code: "INVALID_INPUT" };
  }
  if (input.activityStatus !== "published") return { allowed: false, code: "ACTIVITY_NOT_PUBLISHED" };
  if (input.availableFrom && input.now.getTime() < input.availableFrom.getTime()) return { allowed: false, code: "ACTIVITY_NOT_YET_AVAILABLE" };
  if (input.availableUntil && input.now.getTime() > input.availableUntil.getTime()) return { allowed: false, code: "ACTIVITY_CLOSED" };
  if (input.currentState === "completed") {
    return input.requestedState === "completed"
      ? { allowed: true, action: "unchanged", state: "completed" }
      : { allowed: false, code: "COMPLETION_IS_TERMINAL" };
  }
  if (input.actorRole === "student") {
    if (!input.activeEnrollment) return { allowed: false, code: "ACTIVE_ENROLLMENT_REQUIRED" };
    if (input.completionMode !== "self_attested") return { allowed: false, code: "INSTRUCTOR_COMPLETION_REQUIRED" };
  } else if (!input.instructorAssigned && !(input.actorRole === "course_admin" && input.hasManagePermission)) {
    return { allowed: false, code: "COURSE_STAFF_SCOPE_REQUIRED" };
  }
  if (input.actorRole !== "student" && !input.hasManagePermission) {
    return { allowed: false, code: "ACTIVITY_MANAGE_PERMISSION_REQUIRED" };
  }
  if (input.requestedState === "in_progress") {
    if (input.currentState !== "not_started") return { allowed: false, code: "INVALID_COMPLETION_TRANSITION" };
    return { allowed: true, action: "start", state: "in_progress" };
  }
  if (input.currentState !== "not_started" && input.currentState !== "in_progress") {
    return { allowed: false, code: "INVALID_COMPLETION_TRANSITION" };
  }
  return { allowed: true, action: "complete", state: "completed" };
}
