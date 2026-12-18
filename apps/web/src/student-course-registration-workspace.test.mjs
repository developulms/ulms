import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { isStudentOfferingList, isMyEnrollmentList, isStudentEnrollment } from "./student-enrollment-contract.mjs";

const offering = {
  _id: "offering-1", tenantId: "tenant-1", code: "CS101", title: "Computing",
  courseId: "course-1", academicTermId: "calendar-1:T1", organizationId: "dept-1",
  status: "active", gradebookGuardRevision: 1,
  createdAt: "2026-12-12T10:00:00.000Z", updatedAt: "2026-12-12T10:00:00.000Z"
};
const enrollment = {
  resourceId: "enrollment-1", displayName: "CS101 · Computing",
  parentResourceType: "course_offering", parentResourceId: "offering-1",
  status: "active", createdAt: "2026-12-12T10:00:00.000Z", updatedAt: "2026-12-12T10:00:00.000Z"
};

test("student self-service contracts accept only documented API projections", () => {
  assert.equal(isStudentOfferingList({ items: [offering], limit: 100 }), true);
  assert.equal(isStudentOfferingList({ items: [{ ...offering, status: "draft" }], limit: 100 }), false);
  assert.equal(isMyEnrollmentList({ items: [enrollment], limit: 100 }), true);
  assert.equal(isMyEnrollmentList({ items: [{ ...enrollment, studentResourceId: "private" }], limit: 100 }), false);
  assert.equal(isMyEnrollmentList({ items: [{ ...enrollment, tenantId: "tenant-1" }], limit: 100 }), false);
  assert.equal(isStudentEnrollment(enrollment), true);
  assert.equal(isStudentEnrollment({ ...enrollment, status: "archived" }), true);
  assert.equal(isStudentEnrollment({ ...enrollment, status: "pending" }), false);
  assert.equal(isStudentEnrollment({ ...enrollment, studentResourceId: "private" }), false);
  assert.equal(isStudentEnrollment({ ...enrollment, tenantId: "tenant-1" }), false);
  assert.equal(isStudentEnrollment({ ...enrollment, resourceId: "bad id" }), false);
});

test("student portal adapter reuses the established complete registration lifecycle workspace", async () => {
  const app = await readFile(new URL("./App.tsx", import.meta.url), "utf8");
  const adapter = await readFile(new URL("./StudentEnrollmentWorkspace.tsx", import.meta.url), "utf8");
  const workspace = await readFile(new URL("./StudentCourseRegistrationWorkspace.tsx", import.meta.url), "utf8");
  assert.ok(app.includes('import StudentEnrollmentWorkspace from "./StudentEnrollmentWorkspace"'));
  assert.ok(app.includes("<StudentEnrollmentWorkspace"));
  assert.ok(adapter.includes('import StudentCourseRegistrationWorkspace from "./StudentCourseRegistrationWorkspace"'));
  assert.ok(adapter.includes("<StudentCourseRegistrationWorkspace request={request} />"));
  assert.ok(workspace.includes('"/academic/enrollments/me/available-offerings"'));
  assert.ok(workspace.includes('"/academic/enrollments/me"'));
  assert.ok(workspace.includes("courseOfferingId: offeringId"));
  assert.doesNotMatch(workspace, /studentResourceId:/);
});

test("registration workspace preserves offering search, active enrolments and withdrawn history", async () => {
  const workspace = await readFile(new URL("./StudentCourseRegistrationWorkspace.tsx", import.meta.url), "utf8");
  assert.ok(workspace.includes("Find a course offering"));
  assert.ok(workspace.includes("Show withdrawn registration history"));
  assert.ok(workspace.includes("const visibleHistory = enrollments.filter"));
  assert.ok(workspace.includes("The archived record remains in your history."));
});

test("registration and withdrawal use optimistic concurrency and suppress stale mutations", async () => {
  const workspace = await readFile(new URL("./StudentCourseRegistrationWorkspace.tsx", import.meta.url), "utf8");
  assert.ok(workspace.includes('"/academic/enrollments/me/" + encodeURIComponent(withdrawTarget.resourceId) + "/withdraw"'));
  assert.ok(workspace.includes("expectedUpdatedAt: withdrawTarget.updatedAt"));
  assert.ok(workspace.includes("reason: withdrawReason.trim()"));
  assert.ok(workspace.includes("const mutationSequence = useRef(0)"));
  assert.ok(workspace.includes("if (mutation !== mutationSequence.current) return;"));
  assert.ok(workspace.includes("mutationSequence.current += 1"));
});

test("registration eligibility limitations remain explicit instead of being presented as implemented", async () => {
  const workspace = await readFile(new URL("./StudentCourseRegistrationWorkspace.tsx", import.meta.url), "utf8");
  assert.match(workspace, /does not yet expose waitlist management, prerequisite-rule evaluation, fee-hold clearance or timetable-collision checks/);
});

test("registration and withdrawal validate their authoritative mutation projections before reporting success", async () => {
  const workspace = await readFile(new URL("./StudentCourseRegistrationWorkspace.tsx", import.meta.url), "utf8");
  assert.match(workspace, /const result: unknown = await request<unknown>\("\/academic\/enrollments\/me"/);
  assert.match(workspace, /!isStudentEnrollment\(result\) \|\| result\.status !== "active" \|\| result\.parentResourceId !== offeringId/);
  assert.match(workspace, /const result: unknown = await request<unknown>\("\/academic\/enrollments\/me\//);
  assert.match(workspace, /!isStudentEnrollment\(result\) \|\| result\.status !== "archived" \|\| result\.resourceId !== withdrawTarget\.resourceId/);
  assert.match(workspace, /registration response failed validation/);
  assert.match(workspace, /withdrawal response failed validation/);
});

test("registration workspace keeps independent API availability and never reports unavailable data as zero or empty", async () => {
  const workspace = await readFile(new URL("./StudentCourseRegistrationWorkspace.tsx", import.meta.url), "utf8");
  assert.match(workspace, /availability\.offerings === "ready" \? offerings\.length : "—"/);
  assert.match(workspace, /availability\.enrollments === "ready" \? enrollments\.length : "—"/);
  assert.match(workspace, /Eligible course offerings are unavailable or could not be verified\. No empty result is assumed\./);
  assert.match(workspace, /Your enrolment history is unavailable or could not be verified\. No empty result is assumed\./);
  assert.match(workspace, /const registrationReady = availability\.offerings === "ready" && availability\.enrollments === "ready"/);
  assert.match(workspace, /disabled=\{loading \|\| !registrationReady \|\| Boolean\(savingOffering\)\}/);
});

test("student withdrawal requires a verified active enrolment and rejects stale modal snapshots", async () => {
  const workspace = await readFile(new URL("./StudentCourseRegistrationWorkspace.tsx", import.meta.url), "utf8");
  assert.match(workspace, /availability\.enrollments !== "ready" \|\| loading \|\| savingOffering/);
  assert.match(workspace, /const currentTarget = enrollments\.find\(item => item\.resourceId === withdrawTarget\.resourceId\)/);
  assert.match(workspace, /currentTarget\.status !== "active" \|\| currentTarget\.updatedAt !== withdrawTarget\.updatedAt/);
  assert.match(workspace, /This enrolment is no longer the verified active version\. Refresh your history before attempting a withdrawal\./);
  assert.match(workspace, /disabled=\{loading \|\| availability\.enrollments !== "ready" \|\| Boolean\(savingOffering\)\} onClick=\{\(\) => \{setWithdrawTarget\(item\);/);
  assert.match(workspace, /disabled=\{loading \|\| availability\.enrollments !== "ready" \|\| Boolean\(savingOffering\) \|\| withdrawReason\.trim\(\)\.length < 5\}/);
});

test("student registration distinguishes authorization denial from unavailable API responses", async () => {
  const workspace = await readFile(new URL("./StudentCourseRegistrationWorkspace.tsx", import.meta.url), "utf8");
  assert.match(workspace, /"unauthorized" \| "unavailable"/);
  assert.match(workspace, /offeringResult\.status === "rejected" && offeringResult\.reason instanceof Error && offeringResult\.reason\.message === "AUTH" \? "unauthorized" : "unavailable"/);
  assert.match(workspace, /enrollmentResult\.status === "rejected" && enrollmentResult\.reason instanceof Error && enrollmentResult\.reason\.message === "AUTH" \? "unauthorized" : "unavailable"/);
  assert.match(workspace, /Access to eligible course offerings is denied/);
  assert.match(workspace, /Access to your enrolment history is denied/);
  assert.match(workspace, /eligible course offerings access denied/);
  assert.match(workspace, /enrolment history access denied/);
  assert.match(workspace, /No empty result is assumed/);
});


test("both student course registration tables have descriptive captions and explicit column header semantics", async () => {
 const workspace = await readFile(new URL("./StudentCourseRegistrationWorkspace.tsx", import.meta.url), "utf8");
 assert.match(workspace, /<caption>Active course offerings available for registration<\/caption>/);
 assert.match(workspace, /<caption>My course enrolment history, including course offering, registration date, status and available actions<\/caption>/);
 assert.equal((workspace.match(/<th scope="col">/g) ?? []).length, 9);
 assert.equal((workspace.match(/<th>/g) ?? []).length, 0);
});


test("student registration clears tenant-scoped records and invalidates pending mutations on institution switch", async () => {
  const workspace = await readFile(new URL("./StudentCourseRegistrationWorkspace.tsx", import.meta.url), "utf8");
  assert.match(workspace, /window\.addEventListener\("ulms:tenant-context-changed", handleTenantChange\)/);
  assert.match(workspace, /setOfferings\(\[\]\)/);
  assert.match(workspace, /setEnrollments\(\[\]\)/);
  assert.match(workspace, /setWithdrawTarget\(null\)/);
  assert.match(workspace, /setWithdrawReason\("".*\)/);
  assert.match(workspace, /mutationSequence\.current \+= 1/);
  assert.match(workspace, /Institution changed\. Reloading course offerings and enrolment history for the active institution\./);
  assert.match(workspace, /window\.removeEventListener\("ulms:tenant-context-changed", handleTenantChange\)/);
});

test("student registration clears protected records and disables actions on session expiry", async () => {
  const workspace = await readFile(new URL("./StudentCourseRegistrationWorkspace.tsx", import.meta.url), "utf8");
  assert.match(workspace, /window\.addEventListener\("ulms:session-expired", handleSessionExpired\)/);
  assert.match(workspace, /setAvailability\(\{ offerings: "unauthorized", enrollments: "unauthorized" \}\)/);
  assert.match(workspace, /Your session has expired\. Sign in again to view or change course registrations\./);
  assert.match(workspace, /window\.removeEventListener\("ulms:session-expired", handleSessionExpired\)/);
});
