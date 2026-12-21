const test = require("node:test");
const assert = require("node:assert/strict");
const { evaluateCourseWorkspaceAccess } = require("../dist/learning/course-workspace-access-policy");

const base = {
  tenantId: "tenant-a", subjectId: "student-1", offeringId: "offering-1",
  offeringTenantId: "tenant-a", courseTenantId: "tenant-a", membershipTenantId: "tenant-a",
  membershipStatus: "active", roles: ["student"], offeringStatus: "active",
  courseStatus: "published", activeEnrollment: true, instructorAssigned: false,
  hasCourseManagePermission: false
};

test("grants only learner capabilities for an active enrolled learner", () => {
  const result = evaluateCourseWorkspaceAccess(base);
  assert.equal(result.allowed, true);
  assert.equal(result.code, "WORKSPACE_ACCESS_GRANTED");
  assert.ok(result.capabilities.includes("assignments.submit"));
  assert.ok(result.capabilities.includes("discussion.post"));
  assert.ok(!result.capabilities.includes("assignments.manage"));
  assert.ok(Object.isFrozen(result));
  assert.ok(Object.isFrozen(result.capabilities));
});

test("grants teaching capabilities only to an assigned instructor", () => {
  const result = evaluateCourseWorkspaceAccess({
    ...base, roles: ["instructor"], activeEnrollment: false, instructorAssigned: true
  });
  assert.equal(result.allowed, true);
  assert.ok(result.capabilities.includes("submissions.review"));
  assert.ok(result.capabilities.includes("materials.manage"));
  assert.ok(!result.capabilities.includes("assignments.submit"));
});

test("requires explicit course-management permission for course administrators", () => {
  assert.equal(evaluateCourseWorkspaceAccess({
    ...base, roles: ["course_admin"], activeEnrollment: false
  }).code, "WORKSPACE_ROLE_NOT_ENTITLED");
  const result = evaluateCourseWorkspaceAccess({
    ...base, roles: ["course_admin"], activeEnrollment: false, hasCourseManagePermission: true
  });
  assert.equal(result.allowed, true);
  assert.ok(result.capabilities.includes("assignments.manage"));
});

test("fails closed on cross-tenant records and inactive membership", () => {
  assert.equal(evaluateCourseWorkspaceAccess({ ...base, courseTenantId: "tenant-b" }).code, "WORKSPACE_TENANT_MISMATCH");
  assert.equal(evaluateCourseWorkspaceAccess({ ...base, membershipStatus: "suspended" }).code, "WORKSPACE_MEMBERSHIP_INACTIVE");
});

test("fails closed for inactive offerings and unpublished courses", () => {
  assert.equal(evaluateCourseWorkspaceAccess({ ...base, offeringStatus: "cancelled" }).code, "WORKSPACE_OFFERING_INACTIVE");
  assert.equal(evaluateCourseWorkspaceAccess({ ...base, courseStatus: "draft" }).code, "WORKSPACE_COURSE_UNAVAILABLE");
});

test("does not grant a student workspace without active enrollment or an instructor without assignment", () => {
  assert.equal(evaluateCourseWorkspaceAccess({ ...base, activeEnrollment: false }).code, "WORKSPACE_ROLE_NOT_ENTITLED");
  assert.equal(evaluateCourseWorkspaceAccess({
    ...base, roles: ["instructor"], instructorAssigned: false
  }).code, "WORKSPACE_ROLE_NOT_ENTITLED");
});

test("rejects malformed, duplicate and unsupported context", () => {
  assert.equal(evaluateCourseWorkspaceAccess({ ...base, tenantId: "../tenant" }).code, "WORKSPACE_IDENTITY_INVALID");
  assert.equal(evaluateCourseWorkspaceAccess({ ...base, roles: ["student", "student"] }).code, "WORKSPACE_CONTEXT_INVALID");
  assert.equal(evaluateCourseWorkspaceAccess({ ...base, roles: ["platform_admin"] }).code, "WORKSPACE_ROLE_INVALID");
  assert.equal(evaluateCourseWorkspaceAccess({ ...base, injected: true }).code, "WORKSPACE_CONTEXT_UNSUPPORTED_FIELDS");
  assert.equal(evaluateCourseWorkspaceAccess(null).code, "WORKSPACE_CONTEXT_INVALID");
});
