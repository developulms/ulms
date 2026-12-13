import test from "node:test";
import assert from "node:assert/strict";
import { buildCoursePayload, buildCourseOfferingPayload } from "./course-offering-input.mjs";

const course = { code: "  cs-101 ", title: "  Intro to Computing  ", credits: "3.5", description: "  Foundations  ", departmentId: "dept-1" };
const offering = { code: "  cs101-2027 ", courseId: "course-1", calendarId: "calendar-1", termCode: " term1 ", organizationId: "department-1", maxEnrollment: "120" };
const updatedAt = "2026-12-13T00:00:00.000Z";

test("normalizes course payloads and preserves optimistic concurrency on edits", () => {
  assert.deepEqual(buildCoursePayload(course), { code: "CS-101", title: "Intro to Computing", credits: 3.5, description: "Foundations", departmentId: "dept-1" });
  assert.equal(buildCoursePayload(course, updatedAt).expectedUpdatedAt, updatedAt);
});

test("rejects invalid course code, title, description, credits and department references", () => {
  assert.throws(() => buildCoursePayload({ ...course, code: "x" }), { message: "COURSE_CODE_INVALID" });
  assert.throws(() => buildCoursePayload({ ...course, title: " " }), { message: "COURSE_TITLE_INVALID" });
  assert.throws(() => buildCoursePayload({ ...course, description: "x".repeat(2001) }), { message: "COURSE_DESCRIPTION_INVALID" });
  for (const credits of ["", "abc", "Infinity", "0", "-1", "60.1"]) assert.throws(() => buildCoursePayload({ ...course, credits }), { message: "COURSE_CREDITS_INVALID" });
  assert.throws(() => buildCoursePayload({ ...course, departmentId: "bad id" }), { message: "COURSE_DEPARTMENT_INVALID" });
  assert.throws(() => buildCoursePayload(course, "not-a-version"), { message: "COURSE_VERSION_INVALID" });
});

test("normalizes course-offering creation and capacity values", () => {
  assert.deepEqual(buildCourseOfferingPayload(offering), {
    code: "CS101-2027", organizationId: "department-1", maxEnrollment: 120,
    courseId: "course-1", calendarId: "calendar-1", termCode: "TERM1"
  });
});

test("offering edits preserve the expected version and do not accept mutable course or term reassignment", () => {
  assert.deepEqual(buildCourseOfferingPayload({ ...offering, courseId: "ignored", calendarId: "ignored", termCode: "ignored" }, updatedAt), {
    code: "CS101-2027", organizationId: "department-1", maxEnrollment: 120, expectedUpdatedAt: updatedAt
  });
});

test("rejects invalid offering codes, organization, course, calendar, term, capacity and version", () => {
  assert.throws(() => buildCourseOfferingPayload({ ...offering, code: "x" }), { message: "OFFERING_CODE_INVALID" });
  assert.throws(() => buildCourseOfferingPayload({ ...offering, organizationId: "bad id" }), { message: "OFFERING_ORGANIZATION_INVALID" });
  assert.throws(() => buildCourseOfferingPayload({ ...offering, courseId: "bad id" }), { message: "OFFERING_COURSE_INVALID" });
  assert.throws(() => buildCourseOfferingPayload({ ...offering, calendarId: "bad id" }), { message: "OFFERING_CALENDAR_INVALID" });
  assert.throws(() => buildCourseOfferingPayload({ ...offering, termCode: "x" }), { message: "OFFERING_TERM_INVALID" });
  for (const maxEnrollment of ["abc", "1.5", "0", "-1", "100001"]) assert.throws(() => buildCourseOfferingPayload({ ...offering, maxEnrollment }), { message: "OFFERING_CAPACITY_INVALID" });
  assert.throws(() => buildCourseOfferingPayload(offering, "invalid-version"), { message: "OFFERING_VERSION_INVALID" });
});
