const test = require("node:test");
const assert = require("node:assert/strict");
const { ForbiddenException, ConflictException, ServiceUnavailableException } = require("@nestjs/common");
const { InstitutionalResourceService } = require("../dist/academic/institutional-resource.service");

function harness({ membership = true, links = 1, duplicate = false, curriculumCourseId = "course-101", maxEnrollment, calendarStatus = "published", termStatus = "active", registrationStartDate, registrationEndDate, timezone = "UTC" } = {}) {
  const calls = { inserts: [], updates: [], events: [], permissions: [], offeringFilters: [], dependencies: [] };
  const now = new Date();
  const student = {
    _id: "student-registry-id", tenantId: "tenant-1", resourceType: "student",
    resourceId: "student-uuid-1", displayName: "Ada Student", status: "active",
    parentResourceType: "academic_program", parentResourceId: "program-1",
    createdBy: "registrar-1", createdAt: now, updatedAt: now
  };
  const parent = {
    _id: "offering-registry-id", tenantId: "tenant-1", resourceType: "course_offering",
    resourceId: "offering-1", displayName: "Computing 101", status: "active",
    createdBy: "registrar-1", createdAt: now, updatedAt: now
  };
  const enrollment = {
    _id: "enrollment-registry-id", tenantId: "tenant-1", resourceType: "enrollment",
    resourceId: "enrollment-1", displayName: "Ada Student — CS101-2027",
    parentResourceType: "course_offering", parentResourceId: "offering-1",
    studentResourceId: "student-uuid-1", status: "active", createdBy: "student-subject",
    createdAt: now, updatedAt: now
  };
  const resources = {
    findOne: async filter => {
      if (filter.resourceType === "student") return student;
      if (filter.resourceType === "course_offering") return parent;
      if (filter.resourceType === "academic_program") return { _id: "program-resource", tenantId: "tenant-1", resourceType: "academic_program", resourceId: "program-1", displayName: "Computing", status: "active", createdAt: now, updatedAt: now };
      if (filter.resourceType === "enrollment") return duplicate ? enrollment : null;
      return null;
    },
    find: () => ({ sort() { return this; }, limit() { return this; }, toArray: async () => [enrollment] }),
    updateOne: async (filter, update) => { calls.updates.push({ filter, update }); return { modifiedCount: 1 }; },
    insertOne: async record => { calls.inserts.push(record); }
  };
  const identityLinks = {
    find: () => ({ limit() { return this; }, toArray: async () => Array.from({ length: links }, () => ({
      tenantId: "tenant-1", subjectId: "student-subject", studentResourceId: "student-uuid-1",
      status: "ACTIVE", linkedAt: now, linkedBy: "registrar-1"
    })) })
  };
  const memberships = {
    findOne: async () => membership ? {
      tenantId: "tenant-1", subjectId: "student-subject", status: "active", roles: ["student"], permissions: []
    } : null
  };
  const offerings = {
    findOne: async () => ({ _id: "offering-1", tenantId: "tenant-1", code: "CS101-2027", title: "Computing 101", courseId: "course-101", academicTermId: "calendar-1:TERM1", organizationId: "faculty-1", status: "active", gradebookGuardRevision: 0, ...(maxEnrollment !== undefined ? { maxEnrollment } : {}), createdAt: now, updatedAt: now }),
    find: filter => { calls.offeringFilters.push(filter); return { sort() { return this; }, limit() { return this; }, toArray: async () => [{ _id: "offering-1", tenantId: "tenant-1", code: "CS101-2027", title: "Computing 101", courseId: "course-101", academicTermId: "calendar-1:TERM1", organizationId: "faculty-1", status: "active", gradebookGuardRevision: 0, ...(maxEnrollment !== undefined ? { maxEnrollment } : {}), createdAt: now, updatedAt: now }] }; }
  };
  const calendars = {
    findOne: async () => ({
      _id: "calendar-1", tenantId: "tenant-1", timezone, status: calendarStatus,
      terms: [{ code: "TERM1", name: "Term 1", startDate: now, endDate: now, status: termStatus,
        ...(registrationStartDate ? { registrationStartDate: new Date(registrationStartDate) } : {}),
        ...(registrationEndDate ? { registrationEndDate: new Date(registrationEndDate) } : {}) }]
    })
  };
  const curricula = {
    find: () => ({ sort() { return this; }, limit() { return this; }, toArray: async () => [{
      _id: "curriculum-1", tenantId: "tenant-1", programId: "program-1", version: 1,
      title: "Computing curriculum", effectiveFrom: new Date().toISOString().slice(0, 10),
      requirements: [{ courseId: curriculumCourseId, requirementType: "required", credits: 3 }],
      status: "published", createdBy: "registrar-1", updatedBy: "registrar-1",
      createdAt: now, updatedAt: now, publishedAt: now, publishedBy: "registrar-1"
    }] })
  };
  const service = new InstitutionalResourceService(
    { withTransaction: async operation => operation({}) },
    { require: () => ({ tenantId: "tenant-1", subjectId: "student-subject" }) },
    { assertCurrentAllowed: (resource, permission) => calls.permissions.push({ resource, permission }) },
    { append: async event => { calls.events.push(event); return "event-1"; } },
    { forCollection: name => name === "tenant_resource_registry" ? resources :
      name === "academic_course_offerings" ? offerings :
      name === "academic_curricula" ? curricula :
      name === "academic_calendars" ? calendars :
      name === "tenant_student_identity_links" ? identityLinks : memberships },
    {
      register: async (input, session) => { calls.dependencies.push({ action: "register", input, session }); },
      releaseIfRegistered: async (input, session) => { calls.dependencies.push({ action: "release", input, session }); return true; }
    }
  );
  return { service, calls, student, enrollment };
}

test("student self-registration resolves identity only from active tenant membership and identity link", async () => {
  const { service, calls } = harness();
  const result = await service.createMyEnrollment({ courseOfferingId: "offering-1" });
  assert.equal(result.parentResourceId, "offering-1");
  assert.equal(result.status, "active");
  assert.equal(Object.hasOwn(result, "studentResourceId"), false);
  assert.equal(calls.inserts.length, 1);
  assert.equal(calls.inserts[0].studentResourceId, "student-uuid-1");
  assert.equal(calls.inserts[0].createdBy, "student-subject");
  assert.equal(calls.events[0].eventType, "academic.enrollment.self.registered");
  assert.deepEqual(calls.dependencies[0], { action: "register", input: { calendarId: "calendar-1", termCode: "TERM1", dependencyType: "enrolment", dependencyId: calls.inserts[0]._id }, session: {} });
  assert.equal(calls.permissions[0].resource.id, "student-uuid-1");
});

test("student self-registration rejects absent membership and ambiguous active identity links", async () => {
  const noMembership = harness({ membership: false });
  await assert.rejects(noMembership.service.createMyEnrollment({ courseOfferingId: "offering-1" }), ForbiddenException);
  const ambiguous = harness({ links: 2 });
  await assert.rejects(ambiguous.service.createMyEnrollment({ courseOfferingId: "offering-1" }), ServiceUnavailableException);
});

test("student self-registration rejects courses outside the effective published programme curriculum", async () => {
  const { service } = harness({ curriculumCourseId: "another-course" });
  await assert.rejects(service.createMyEnrollment({ courseOfferingId: "offering-1" }), ForbiddenException);
});

test("student self-registration rejects before the term registration window opens", async () => {
  const { service, calls } = harness({
    registrationStartDate: "2999-01-01T00:00:00.000Z",
    registrationEndDate: "2999-01-31T00:00:00.000Z"
  });
  await assert.rejects(service.createMyEnrollment({ courseOfferingId: "offering-1" }), ConflictException);
  assert.equal(calls.inserts.length, 0);
});

test("student self-registration rejects after the term registration window closes", async () => {
  const { service, calls } = harness({
    registrationStartDate: "2000-01-01T00:00:00.000Z",
    registrationEndDate: "2000-01-31T00:00:00.000Z"
  });
  await assert.rejects(service.createMyEnrollment({ courseOfferingId: "offering-1" }), ConflictException);
  assert.equal(calls.inserts.length, 0);
});

test("student self-registration fails closed when a registration window is incomplete", async () => {
  const { service, calls } = harness({ registrationStartDate: "2026-01-01T00:00:00.000Z" });
  await assert.rejects(service.createMyEnrollment({ courseOfferingId: "offering-1" }), ServiceUnavailableException);
  assert.equal(calls.inserts.length, 0);
});

test("student self-registration rejects completed or cancelled academic terms", async () => {
  const { service, calls } = harness({ termStatus: "completed" });
  await assert.rejects(service.createMyEnrollment({ courseOfferingId: "offering-1" }), ConflictException);
  assert.equal(calls.inserts.length, 0);
});

test("student self-registration rejects capacity reached before inserting an enrollment", async () => {
  const { service, calls } = harness({ maxEnrollment: 1 });
  await assert.rejects(service.createMyEnrollment({ courseOfferingId: "offering-1" }), ConflictException);
  assert.equal(calls.inserts.length, 0);
});

test("student self-registration rejects an existing active enrollment", async () => {
  const { service } = harness({ duplicate: true });
  await assert.rejects(service.createMyEnrollment({ courseOfferingId: "offering-1" }), ConflictException);
});

test("full course offerings are excluded from student self-service availability", async () => {
  const { service } = harness({ maxEnrollment: 1 });
  const result = await service.listMyAvailableOfferings();
  assert.deepEqual(result.items, []);
});

test("available course offerings are limited to the student's effective published programme curriculum", async () => {
  const { service, calls } = harness();
  const result = await service.listMyAvailableOfferings();
  assert.deepEqual(result.items.map(item => item._id), ["offering-1"]);
  assert.equal(result.items[0].status, "active");
  assert.deepEqual(calls.offeringFilters[0], { status: "active", courseId: { $in: ["course-101"] } });
  assert.equal(calls.events[0].eventType, "academic.enrollment.self.offerings.listed");
});

test("available offerings omit terms whose registration windows have closed", async () => {
  const { service } = harness({
    registrationStartDate: "2000-01-01T00:00:00.000Z",
    registrationEndDate: "2000-01-31T00:00:00.000Z"
  });
  const result = await service.listMyAvailableOfferings();
  assert.deepEqual(result.items, []);
});

test("students can withdraw only their own active enrolment with a reason and optimistic version", async () => {
  const { service, calls, enrollment } = harness({ duplicate: true });
  const result = await service.withdrawMyEnrollment("enrollment-1", {
    expectedUpdatedAt: enrollment.updatedAt.toISOString(),
    reason: "Student requested course withdrawal."
  });
  assert.equal(result.status, "archived");
  assert.equal(calls.updates.length, 1);
  assert.equal(calls.events[0].eventType, "academic.enrollment.self.withdrawn");
  assert.equal(calls.events[0].payload.reason, "Student requested course withdrawal.");
  assert.deepEqual(calls.dependencies[0], { action: "release", input: { calendarId: "calendar-1", termCode: "TERM1", dependencyType: "enrolment", dependencyId: enrollment._id }, session: {} });
});

test("student self-history returns only the authenticated student's safe enrolment projection", async () => {
  const { service, calls } = harness();
  const result = await service.listMyEnrollments();
  assert.equal(result.items.length, 1);
  assert.equal(result.items[0].resourceId, "enrollment-1");
  assert.equal(Object.hasOwn(result.items[0], "studentResourceId"), false);
  assert.equal(Object.hasOwn(result.items[0], "tenantId"), false);
  assert.equal(calls.events[0].eventType, "academic.enrollment.self.listed");
});


test("privileged registry archival releases the matching enrolment term dependency in its transaction", async () => {
  const { service, calls, enrollment } = harness({ duplicate: true });
  const result = await service.archive("enrollment", enrollment.resourceId, {
    expectedUpdatedAt: enrollment.updatedAt.toISOString(),
    reason: "Registrar approved withdrawal after review."
  });
  assert.equal(result.status, "archived");
  assert.equal(calls.dependencies.length, 1);
  assert.equal(calls.dependencies[0].action, "release");
  assert.equal(calls.dependencies[0].input.dependencyType, "enrolment");
  assert.equal(calls.dependencies[0].input.dependencyId, enrollment._id);
});


test("student self-registration interprets registration start boundaries in the institution timezone", async () => {
  const timezone = "America/Los_Angeles";
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit"
  }).formatToParts(new Date());
  const part = type => parts.find(item => item.type === type)?.value;
  const localToday = [part("year"), part("month"), part("day")].join("-");
  const [year, month, day] = localToday.split("-").map(Number);
  // 02:00Z is still the previous calendar date in Los Angeles, while its
  // UTC date is tomorrow. The institution's registration window is open today.
  const boundary = new Date(Date.UTC(year, month - 1, day + 1, 2));
  const { service, calls } = harness({
    timezone,
    registrationStartDate: boundary.toISOString(),
    registrationEndDate: new Date(Date.UTC(year, month - 1, day + 2, 2)).toISOString()
  });
  const result = await service.createMyEnrollment({ courseOfferingId: "offering-1" });
  assert.equal(result.status, "active");
  assert.equal(calls.inserts.length, 1);
});

test("student self-registration rejects a registration end boundary whose institutional date has passed", async () => {
  const timezone = "America/Los_Angeles";
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit"
  }).formatToParts(new Date());
  const part = type => parts.find(item => item.type === type)?.value;
  const [year, month, day] = [part("year"), part("month"), part("day")].map(Number);
  // The UTC date is today, but in Los Angeles this instant belongs to yesterday.
  const expiredBoundary = new Date(Date.UTC(year, month - 1, day, 2));
  const { service, calls } = harness({
    timezone,
    registrationStartDate: new Date(Date.UTC(year, month - 1, day - 10, 2)).toISOString(),
    registrationEndDate: expiredBoundary.toISOString()
  });
  await assert.rejects(service.createMyEnrollment({ courseOfferingId: "offering-1" }), ConflictException);
  assert.equal(calls.inserts.length, 0);
});
