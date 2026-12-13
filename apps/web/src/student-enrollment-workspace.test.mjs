import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { isStudentOfferingList, isMyEnrollmentList } from "./student-enrollment-contract.mjs";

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

test("student self-service contracts reject malformed, private and cross-scope projections", () => {
  assert.equal(isStudentOfferingList({ items: [offering], limit: 100 }), true);
  assert.equal(isStudentOfferingList({ items: [{ ...offering, status: "draft" }], limit: 100 }), false);
  assert.equal(isMyEnrollmentList({ items: [enrollment], limit: 100 }), true);
  assert.equal(isMyEnrollmentList({ items: [{ ...enrollment, studentResourceId: "private" }], limit: 100 }), false);
  assert.equal(isMyEnrollmentList({ items: [{ ...enrollment, tenantId: "tenant-1" }], limit: 100 }), false);
  assert.equal(isMyEnrollmentList({ items: [enrollment, enrollment], limit: 100 }), false);
});

test("student workspace adapter composes the existing lifecycle UI rather than duplicating it", async () => {
  const adapter = await readFile(new URL("./StudentEnrollmentWorkspace.tsx", import.meta.url), "utf8");
  const lifecycle = await readFile(new URL("./StudentCourseRegistrationWorkspace.tsx", import.meta.url), "utf8");
  assert.ok(adapter.includes('import StudentCourseRegistrationWorkspace from "./StudentCourseRegistrationWorkspace"'));
  assert.ok(adapter.includes("<StudentCourseRegistrationWorkspace request={request} />"));
  assert.ok(lifecycle.includes("Find a course offering"));
  assert.ok(lifecycle.includes("Show withdrawn registration history"));
});
