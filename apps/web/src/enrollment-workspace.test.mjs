import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  isActiveStudentList, isActiveCourseOfferingList, isEnrollmentResourceList
} from "./enrollment-contract.mjs";

const student = { resourceId: "student-1", resourceType: "student", displayName: "Ada Learner", status: "active", updatedAt: "2026-12-12T10:00:00.000Z" };
const offering = {
  _id: "offering-1", code: "CS101-2027", title: "Computing", courseId: "course-1",
  academicTermId: "calendar-1:SEM1", organizationId: "department-1",
  status: "active", gradebookGuardRevision: 3, updatedAt: "2026-12-12T10:00:00.000Z"
};
const enrollment = {
  resourceId: "enrollment-1", resourceType: "enrollment", displayName: "Ada Learner",
  parentResourceType: "course_offering", parentResourceId: "offering-1",
  status: "active", updatedAt: "2026-12-12T10:00:00.000Z"
};

test("Enrolment navigation opens a dedicated API-backed registration workspace", async () => {
  const app = await readFile(new URL("./App.tsx", import.meta.url), "utf8");
  const workspace = await readFile(new URL("./EnrollmentWorkspace.tsx", import.meta.url), "utf8");
  assert.ok(app.includes('import EnrollmentWorkspace from "./EnrollmentWorkspace"'));
  assert.ok(app.includes('view==="enrolment"?'));
  assert.ok(workspace.includes('"/academic/resources?resourceType=student&status=active&limit=100"'));
  assert.ok(workspace.includes('"/academic/course-offerings?status=active&limit=100"'));
  assert.ok(workspace.includes('resourceType: "enrollment"'));
  assert.ok(workspace.includes('"/archive"'));
  assert.ok(workspace.includes("expectedUpdatedAt: withdrawal.updatedAt"));
});

test("student and active offering response contracts reject malformed and over-disclosing data", () => {
  assert.equal(isActiveStudentList({ items: [student], limit: 100 }), true);
  assert.equal(isActiveStudentList({ items: [{ ...student, studentResourceId: "another-student" }], limit: 100 }), false);
  assert.equal(isActiveStudentList({ items: [{ ...student, status: "archived" }], limit: 100 }), false);
  assert.equal(isActiveCourseOfferingList({ items: [offering], limit: 100 }), true);
  assert.equal(isActiveCourseOfferingList({ items: [{ ...offering, status: "closed" }], limit: 100 }), false);
  assert.equal(isActiveCourseOfferingList({ items: [{ ...offering, gradebookGuardRevision: -1 }], limit: 100 }), false);
});

test("enrollment list is bound to the selected offering and never discloses student resource identifiers", () => {
  assert.equal(isEnrollmentResourceList({ items: [enrollment], limit: 100 }, "offering-1"), true);
  assert.equal(isEnrollmentResourceList({ items: [enrollment], limit: 100 }, "other-offering"), false);
  assert.equal(isEnrollmentResourceList({ items: [{ ...enrollment, studentResourceId: "student-1" }], limit: 100 }, "offering-1"), false);
  assert.equal(isEnrollmentResourceList({ items: [{ ...enrollment, parentResourceType: "department" }], limit: 100 }, "offering-1"), false);
});


test("enrollment and withdrawal only report verified register state after refresh succeeds", async () => {
  const workspace = await readFile(new URL("./EnrollmentWorkspace.tsx", import.meta.url), "utf8");
  assert.match(workspace, /const loadEnrollments = useCallback\(async \(id: string\): Promise<boolean> =>/);
  assert.match(workspace, /The enrolment request was accepted, but the active enrolment register could not be refreshed/);
  assert.match(workspace, /The withdrawal request was accepted, but the active enrolment register could not be refreshed/);
  assert.ok(workspace.indexOf("const refreshed = await loadEnrollments(selectedOffering._id)") < workspace.indexOf("Student enrolled."));
});
