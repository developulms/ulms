export type WorkspaceRole = "student" | "instructor" | "course_admin";
export type WorkspaceCapability =
  | "course.read" | "materials.read" | "activities.read" | "discussion.read"
  | "assignments.read" | "assignments.submit" | "discussion.post"
  | "materials.manage" | "activities.manage" | "assignments.manage"
  | "submissions.review" | "discussion.moderate";

export interface CourseWorkspaceAccessInput {
  /** All identity and registry facts must be resolved by trusted server-side services. */
  readonly tenantId: string;
  readonly subjectId: string;
  readonly offeringId: string;
  readonly offeringTenantId: string;
  readonly courseTenantId: string;
  readonly membershipTenantId: string;
  readonly membershipStatus: "active" | "suspended" | "inactive";
  readonly roles: readonly WorkspaceRole[];
  readonly offeringStatus: "active" | "cancelled" | "completed" | "archived";
  readonly courseStatus: "published" | "draft" | "archived";
  readonly activeEnrollment: boolean;
  readonly instructorAssigned: boolean;
  readonly hasCourseManagePermission: boolean;
}

export interface CourseWorkspaceAccessDecision {
  readonly allowed: boolean;
  readonly code: string;
  readonly tenantId?: string;
  readonly offeringId?: string;
  readonly capabilities: readonly WorkspaceCapability[];
}

const ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const ROLES = new Set<WorkspaceRole>(["student", "instructor", "course_admin"]);
const EMPTY: readonly WorkspaceCapability[] = Object.freeze([]);

function deny(code: string): CourseWorkspaceAccessDecision {
  return Object.freeze({ allowed: false, code, capabilities: EMPTY });
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

/**
 * Fail-closed capability evaluation for LRN-001.
 *
 * This helper is not an authentication or persistence boundary. Callers must
 * derive the subject and tenant from verified identity, resolve membership,
 * enrollment, teaching assignment and course/offering state from authoritative
 * tenant-scoped records, and enforce the resulting capabilities on every API.
 */
export function evaluateCourseWorkspaceAccess(
  input: CourseWorkspaceAccessInput
): CourseWorkspaceAccessDecision {
  if (!isPlainObject(input)) return deny("WORKSPACE_CONTEXT_INVALID");
  const allowedKeys = new Set([
    "tenantId", "subjectId", "offeringId", "offeringTenantId", "courseTenantId",
    "membershipTenantId", "membershipStatus", "roles", "offeringStatus",
    "courseStatus", "activeEnrollment", "instructorAssigned", "hasCourseManagePermission"
  ]);
  if (Object.keys(input).some(key => !allowedKeys.has(key))) return deny("WORKSPACE_CONTEXT_UNSUPPORTED_FIELDS");

  for (const key of ["tenantId", "subjectId", "offeringId", "offeringTenantId", "courseTenantId", "membershipTenantId"] as const) {
    if (typeof input[key] !== "string" || !ID.test(input[key] as string)) return deny("WORKSPACE_IDENTITY_INVALID");
  }
  if (input.tenantId !== input.offeringTenantId ||
      input.tenantId !== input.courseTenantId ||
      input.tenantId !== input.membershipTenantId) return deny("WORKSPACE_TENANT_MISMATCH");
  if (input.membershipStatus !== "active") return deny("WORKSPACE_MEMBERSHIP_INACTIVE");
  if (input.offeringStatus !== "active") return deny("WORKSPACE_OFFERING_INACTIVE");
  if (input.courseStatus !== "published") return deny("WORKSPACE_COURSE_UNAVAILABLE");
  if (!Array.isArray(input.roles) || input.roles.length === 0 ||
      input.roles.some(role => typeof role !== "string" || !ROLES.has(role as WorkspaceRole))) {
    return deny("WORKSPACE_ROLE_INVALID");
  }
  if (new Set(input.roles).size !== input.roles.length ||
      typeof input.activeEnrollment !== "boolean" ||
      typeof input.instructorAssigned !== "boolean" ||
      typeof input.hasCourseManagePermission !== "boolean") return deny("WORKSPACE_CONTEXT_INVALID");

  const roles = new Set(input.roles as WorkspaceRole[]);
  const capabilities = new Set<WorkspaceCapability>();
  const learner = roles.has("student") && input.activeEnrollment;
  const instructor = roles.has("instructor") && input.instructorAssigned;
  const administrator = roles.has("course_admin") && input.hasCourseManagePermission;

  if (learner) {
    for (const capability of [
      "course.read", "materials.read", "activities.read", "discussion.read",
      "assignments.read", "assignments.submit", "discussion.post"
    ] as const) capabilities.add(capability);
  }
  if (instructor || administrator) {
    for (const capability of [
      "course.read", "materials.read", "activities.read", "discussion.read",
      "assignments.read", "discussion.post", "materials.manage", "activities.manage",
      "assignments.manage", "submissions.review", "discussion.moderate"
    ] as const) capabilities.add(capability);
  }
  if (capabilities.size === 0) return deny("WORKSPACE_ROLE_NOT_ENTITLED");

  return Object.freeze({
    allowed: true,
    code: "WORKSPACE_ACCESS_GRANTED",
    tenantId: input.tenantId as string,
    offeringId: input.offeringId as string,
    capabilities: Object.freeze([...capabilities].sort())
  });
}
