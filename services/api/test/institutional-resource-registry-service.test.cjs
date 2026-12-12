const test = require("node:test");
const assert = require("node:assert/strict");
const { BadRequestException, ConflictException } = require("@nestjs/common");
const { InstitutionalResourceService } = require("../dist/academic/institutional-resource.service");

function harness({ parent = null, student = null, child = null, offering = null } = {}) {
  const calls = { queries: [], inserts: [], updates: [], events: [] };
  const collection = {
    findOne: async (filter) => {
      calls.queries.push(filter);
      if (filter.parentResourceType !== undefined) return child;
      if (parent && filter.resourceType === parent.resourceType) return parent;
      if (filter.resourceType === "student") return student;
      return null;
    },
    updateOne: async (filter, update) => { calls.updates.push({ filter, update }); return { modifiedCount: 1 }; },
    insertOne: async (document) => { calls.inserts.push(document); return { acknowledged: true }; }
  };
  const service = new InstitutionalResourceService(
    { withTransaction: async operation => operation({}) },
    { require: () => ({ tenantId: "tenant-1", subjectId: "operator-1" }) },
    { assertCurrentAllowed: () => undefined },
    { append: async event => { calls.events.push(event); return "event-1"; } },
    { forCollection: name => name === "academic_course_offerings" ? { findOne: async () => offering } : collection }
  );
  return { service, calls };
}

test("institutional resource creation validates payloads before starting persistence", async () => {
  const { service, calls } = harness();
  await assert.rejects(service.create({ resourceType: "unknown", resourceId: "r1", displayName: "Resource" }), BadRequestException);
  await assert.rejects(service.create({ resourceType: "student", resourceId: "r1", displayName: "Resource", parentResourceType: "faculty" }), BadRequestException);
  assert.equal(calls.inserts.length, 0);
});

test("institutional resource registration is tenant-context scoped and emits actor-attributed outbox event", async () => {
  const parent = {
    _id: "parent-record", tenantId: "tenant-1", resourceType: "faculty", resourceId: "faculty-1",
    displayName: "Faculty", status: "active", updatedAt: new Date("2026-12-01T00:00:00.000Z")
  };
  const { service, calls } = harness({ parent });
  const result = await service.create({
    resourceType: "student", resourceId: "student-1", displayName: "Student One",
    parentResourceType: "faculty", parentResourceId: "faculty-1"
  });
  assert.equal(result.tenantId, "tenant-1");
  assert.equal(result.resourceId, "student-1");
  assert.equal(Object.hasOwn(result, "createdBy"), false);
  assert.equal(calls.inserts[0].createdBy, "operator-1");
  assert.equal(calls.events[0].eventType, "academic.resource.registered");
  assert.equal(calls.events[0].payload.actorSubjectId, "operator-1");
  assert.equal(calls.queries[0].resourceId, "faculty-1");
  assert.equal(calls.updates.length, 1);
});

test("institutional resource archive blocks active children and records successful leaf archival", async () => {
  const active = {
    _id: "registry-student-1", tenantId: "tenant-1", resourceType: "student", resourceId: "student-1",
    displayName: "Student One", status: "active", createdBy: "operator-1",
    createdAt: new Date("2026-12-01T00:00:00.000Z"), updatedAt: new Date("2026-12-01T00:00:00.000Z")
  };
  const blocked = harness({ child: { _id: "child-1" } });
  // Supply the current row through the mock collection before its child lookup.
  const original = blocked.service;
  assert.ok(original);
  const serviceWithChild = new InstitutionalResourceService(
    { withTransaction: async operation => operation({}) },
    { require: () => ({ tenantId: "tenant-1", subjectId: "operator-1" }) },
    { assertCurrentAllowed: () => undefined },
    { append: async () => "event-1" },
    { forCollection: () => ({ findOne: async filter => filter.parentResourceType ? { _id: "child-1" } : active, updateOne: async () => ({ modifiedCount: 1 }) }) }
  );
  await assert.rejects(serviceWithChild.archive("student", "student-1"), ConflictException);

  const calls = { events: [] };
  const serviceLeaf = new InstitutionalResourceService(
    { withTransaction: async operation => operation({}) },
    { require: () => ({ tenantId: "tenant-1", subjectId: "operator-1" }) },
    { assertCurrentAllowed: () => undefined },
    { append: async event => { calls.events.push(event); return "event-1"; } },
    { forCollection: () => ({
      findOne: async filter => filter.studentResourceId ? null : filter.parentResourceType ? null : active,
      updateOne: async () => ({ modifiedCount: 1 })
    }) }
  );
  const archivedStudent = await serviceLeaf.archive("student", "student-1");
  assert.equal(archivedStudent.resourceType, "student");
  assert.equal(archivedStudent.resourceId, "student-1");
  assert.equal(archivedStudent.status, "archived");
  assert.equal(typeof archivedStudent.updatedAt, "string");
  assert.equal(calls.events[0].eventType, "academic.resource.archived");
  assert.equal(calls.events[0].payload.actorSubjectId, "operator-1");
});

test("enrollment identity link is accepted only for an enrollment and must resolve to an active student in the tenant", async () => {
  const parent = { _id: "offering-record", tenantId: "tenant-1", resourceType: "course_offering", resourceId: "offering-1", displayName: "Offering", status: "active", updatedAt: new Date("2026-12-01T00:00:00.000Z") };
  const { service, calls } = harness({ parent, offering: { _id: "offering-1", status: "active" } });
  await assert.rejects(service.create({
    resourceType: "staff", resourceId: "staff-1", displayName: "Staff One", studentResourceId: "student-1"
  }), ConflictException);
  await assert.rejects(service.create({
    resourceType: "enrollment", resourceId: "enroll-1", displayName: "Enrollment One", parentResourceType: "course_offering", parentResourceId: "offering-1", studentResourceId: "student-missing"
  }), /active student resource was not found/);
  assert.equal(calls.inserts.length, 0);
});

test("enrollment creation requires an active course offering and prevents a duplicate active student offering pair", async () => {
  const parent = { _id: "offering-record", tenantId: "tenant-1", resourceType: "course_offering", resourceId: "offering-1", displayName: "Offering", status: "active", updatedAt: new Date("2026-12-01T00:00:00.000Z") };
  const student = { _id: "student-record", tenantId: "tenant-1", resourceType: "student", resourceId: "student-1", displayName: "Ada Learner", status: "active", updatedAt: new Date("2026-12-01T00:00:00.000Z") };
  const payload = {
    resourceType: "enrollment", resourceId: "enroll-2", displayName: "Ada Learner",
    parentResourceType: "course_offering", parentResourceId: "offering-1", studentResourceId: "student-1"
  };
  const inactive = harness({ parent, student });
  await assert.rejects(inactive.service.create(payload), /active course offering/);
  const duplicate = harness({
    parent, student, offering: { _id: "offering-1", status: "active" },
    child: { _id: "existing-enrollment", resourceType: "enrollment", status: "active" }
  });
  await assert.rejects(duplicate.service.create(payload), /already actively enrolled/);
  assert.equal(duplicate.calls.inserts.length, 0);
});

test("enrollment identity link stores only an explicit active same-tenant student reference and audits the link", async () => {
  const student = {
    _id: "student-record", tenantId: "tenant-1", resourceType: "student", resourceId: "student-1",
    displayName: "Ada Learner", status: "active", updatedAt: new Date("2026-12-01T00:00:00.000Z")
  };
  const parent = { _id: "offering-record", tenantId: "tenant-1", resourceType: "course_offering", resourceId: "offering-1", displayName: "Offering", status: "active", updatedAt: new Date("2026-12-01T00:00:00.000Z") };
  const { service, calls } = harness({ student, parent, offering: { _id: "offering-1", status: "active" } });
  const result = await service.create({
    resourceType: "enrollment", resourceId: "enroll-1", displayName: "Enrollment One",
    parentResourceType: "course_offering", parentResourceId: "offering-1", studentResourceId: "student-1"
  });
  assert.equal(calls.inserts[0].studentResourceId, "student-1");
  assert.equal(Object.hasOwn(result, "studentResourceId"), false);
  assert.equal(calls.events[0].payload.studentResourceId, "student-1");
  assert.equal(calls.updates.length, 2);
});

test("student archival is blocked while an active enrollment explicitly links that student", async () => {
  const active = {
    _id: "student-record", tenantId: "tenant-1", resourceType: "student", resourceId: "student-1",
    displayName: "Student One", status: "active", createdBy: "operator-1",
    createdAt: new Date("2026-12-01T00:00:00.000Z"), updatedAt: new Date("2026-12-01T00:00:00.000Z")
  };
  const service = new InstitutionalResourceService(
    { withTransaction: async operation => operation({}) },
    { require: () => ({ tenantId: "tenant-1", subjectId: "operator-1" }) },
    { assertCurrentAllowed: () => undefined },
    { append: async () => "event-1" },
    { forCollection: () => ({
      findOne: async filter => filter.studentResourceId === "student-1"
        ? { _id: "active-enrollment", resourceType: "enrollment", studentResourceId: "student-1" }
        : filter.parentResourceType ? null : active,
      updateOne: async () => ({ modifiedCount: 1 })
    }) }
  );
  await assert.rejects(service.archive("student", "student-1"), /active linked enrollments/);
});

test("generic registry listing excludes creator and student identity-link metadata", async () => {
  const calls = { projection: null };
  const service = new InstitutionalResourceService(
    { withTransaction: async operation => operation({}) },
    { require: () => ({ tenantId: "tenant-1", subjectId: "reader-1" }) },
    { assertCurrentAllowed: () => undefined },
    { append: async () => "event-1" },
    { forCollection: () => ({
      find: () => ({
        sort() { return this; },
        limit() { return this; },
        project(value) { calls.projection = value; return this; },
        toArray: async () => []
      })
    }) }
  );
  const result = await service.list({ resourceType: "enrollment" });
  assert.deepEqual(result, { items: [], limit: 50 });
  assert.deepEqual(calls.projection, { createdBy: 0, studentResourceId: 0 });
});

test("enrollment registry records require both a student link and a course offering", async () => {
  const { service, calls } = harness();
  await assert.rejects(service.create({
    resourceType: "enrollment", resourceId: "enroll-1", displayName: "Enrollment One"
  }), /must link to an explicit student resource/);
  await assert.rejects(service.create({
    resourceType: "enrollment", resourceId: "enroll-1", displayName: "Enrollment One",
    studentResourceId: "student-1"
  }), /must be registered under its course offering/);
  assert.equal(calls.inserts.length, 0);
});
