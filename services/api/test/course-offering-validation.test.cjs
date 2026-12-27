const test = require("node:test");
const assert = require("node:assert/strict");
const { BadRequestException } = require("@nestjs/common");
const {
  validateCreateAcademicCourse,
  validateUpdateAcademicCourse,
  validateCourseLifecycle,
  validateArchiveAcademicCourse,
  validateCreateCourseOffering,
  validateUpdateCourseOffering,
  validateCourseOfferingLifecycle
} = require("../dist/academic/course-offering.validation");

const timestamp = "2026-12-12T10:00:00.000Z";

test("course creation accepts valid catalog data with omitted optional fields", () => {
  assert.doesNotThrow(() => validateCreateAcademicCourse({
    code: "CS101", title: "Introduction to Computing", credits: 3
  }));
});

test("course validation rejects invalid code, title, credits and unknown tenant fields", () => {
  for (const payload of [
    { code: "cs101", title: "Computing", credits: 3 },
    { code: "CS101", title: " ", credits: 3 },
    { code: "CS101", title: "Computing", credits: 0 },
    { code: "CS101", title: "Computing", credits: 3, tenantId: "another-tenant" }
  ]) assert.throws(() => validateCreateAcademicCourse(payload), BadRequestException);
});

test("course updates require optimistic concurrency and permit optional description", () => {
  assert.doesNotThrow(() => validateUpdateAcademicCourse({
    code: "CS101", title: "Introduction to Computing", credits: 3, expectedUpdatedAt: timestamp
  }));
  assert.throws(() => validateUpdateAcademicCourse({
    code: "CS101", title: "Introduction to Computing", credits: 3,
    expectedUpdatedAt: timestamp, status: "active"
  }), BadRequestException);
});

test("course lifecycle requires canonical timestamps and reasoned archival", () => {
  assert.doesNotThrow(() => validateCourseLifecycle({ expectedUpdatedAt: timestamp }));
  assert.doesNotThrow(() => validateArchiveAcademicCourse({ expectedUpdatedAt: timestamp, reason: "Course superseded by revised curriculum." }));
  assert.throws(() => validateArchiveAcademicCourse({ expectedUpdatedAt: timestamp, reason: "no" }), BadRequestException);
});

test("offering creation validates course, calendar, term and organization references", () => {
  assert.doesNotThrow(() => validateCreateCourseOffering({
    code: "CS101-2027-T1", courseId: "course-1", calendarId: "calendar-1",
    termCode: "T1", organizationId: "department-1", maxEnrollment: 40
  }));
  assert.doesNotThrow(() => validateCreateCourseOffering({
    code: "CS101-2027-T1", courseId: "course-1", calendarId: "calendar-1",
    termCode: "T1", organizationId: "department-1", maxEnrollment: null
  }));
  assert.throws(() => validateCreateCourseOffering({
    code: "CS101-2027-T1", courseId: "course-1", calendarId: "calendar-1",
    termCode: "T1", organizationId: "department-1", maxEnrollment: 0
  }), BadRequestException);
  assert.throws(() => validateCreateCourseOffering({
    code: "bad code", courseId: "course-1", calendarId: "calendar-1",
    termCode: "T1", organizationId: "department-1"
  }), BadRequestException);
});

test("offering update and lifecycle reject stale or unapproved fields", () => {
  assert.doesNotThrow(() => validateUpdateCourseOffering({
    code: "CS101-2027-T1", organizationId: "department-1", expectedUpdatedAt: timestamp, maxEnrollment: 25
  }));
  assert.throws(() => validateUpdateCourseOffering({
    code: "CS101-2027-T1", organizationId: "department-1", expectedUpdatedAt: timestamp, maxEnrollment: 100001
  }), BadRequestException);
  assert.throws(() => validateCourseOfferingLifecycle({
    expectedUpdatedAt: timestamp, reason: "not allowed"
  }), BadRequestException);
  assert.doesNotThrow(() => validateCourseOfferingLifecycle({
    expectedUpdatedAt: timestamp, reason: "Offering withdrawn before registration."
  }, true));
  assert.throws(() => validateCourseOfferingLifecycle({
    expectedUpdatedAt: timestamp, reason: "bad"
  }, true), BadRequestException);
});

test("course and offering validators reject Proxy-backed payloads without invoking traps", () => {
  let traps = 0;
  const hostile = value => new Proxy(value, {
    getPrototypeOf() { traps++; throw new Error("prototype trap"); },
    ownKeys() { traps++; throw new Error("keys trap"); },
    getOwnPropertyDescriptor() { traps++; throw new Error("descriptor trap"); }
  });
  assert.throws(() => validateCreateAcademicCourse(hostile({ code: "CS101", title: "Computing", credits: 3 })), BadRequestException);
  assert.throws(() => validateUpdateAcademicCourse(hostile({ code: "CS101", title: "Computing", credits: 3, expectedUpdatedAt: timestamp })), BadRequestException);
  assert.throws(() => validateCourseLifecycle(hostile({ expectedUpdatedAt: timestamp })), BadRequestException);
  assert.throws(() => validateCreateCourseOffering(hostile({ code: "CS101-T1", courseId: "course-1", calendarId: "calendar-1", termCode: "T1", organizationId: "department-1" })), BadRequestException);
  assert.throws(() => validateUpdateCourseOffering(hostile({ code: "CS101-T1", organizationId: "department-1", expectedUpdatedAt: timestamp })), BadRequestException);
  assert.equal(traps, 0);
});

test("course and offering validators reject accessors, symbols and hidden properties without invoking getters", () => {
  let getters = 0;
  const accessor = { code: "CS101", title: "Computing", credits: 3 };
  Object.defineProperty(accessor, "title", { enumerable: true, get() { getters++; return "Computing"; } });
  const symbolField = { code: "CS101", title: "Computing", credits: 3, [Symbol("hidden")]: true };
  const hiddenField = { code: "CS101", title: "Computing", credits: 3 };
  Object.defineProperty(hiddenField, "secret", { value: "unexpected", enumerable: false });
  assert.throws(() => validateCreateAcademicCourse(accessor), BadRequestException);
  assert.throws(() => validateCreateAcademicCourse(symbolField), BadRequestException);
  assert.throws(() => validateCreateAcademicCourse(hiddenField), BadRequestException);
  assert.equal(getters, 0);
});
