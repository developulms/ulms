const test = require("node:test");
const assert = require("node:assert/strict");
const { LearningService } = require("../dist/learning/learning.service");

function cursor(items) {
  return { limit() { return this; }, sort() { return this; }, toArray: async () => items };
}

function harness({ activeOffering = true } = {}) {
  const calls = { offeringFilters: [], assignmentFilters: [] };
  const now = new Date("2026-12-14T00:00:00.000Z");
  const student = { tenantId: "tenant-1", resourceType: "student", resourceId: "student-1", status: "active" };
  const enrollment = { tenantId: "tenant-1", resourceType: "enrollment", resourceId: "enrollment-1", parentResourceId: "offering-1", studentResourceId: "student-1", status: "active" };
  const assignment = { _id: "assignment-1", tenantId: "tenant-1", courseOfferingId: "offering-1", title: "Task", instructions: "Respond", status: "published", createdAt: now, updatedAt: now };
  const resources = {
    findOne: async filter => filter.resourceType === "student" ? student : null,
    find: filter => {
      if (filter.resourceType === "enrollment") return cursor([enrollment]);
      if (filter.resourceType === "course_offering") {
        calls.offeringFilters.push(filter);
        return cursor(activeOffering ? [{ tenantId: "tenant-1", resourceType: "course_offering", resourceId: "offering-1", status: "active" }] : []);
      }
      return cursor([]);
    }
  };
  const memberships = { findOne: async () => ({ tenantId: "tenant-1", subjectId: "student-subject", status: "active", roles: ["student"] }) };
  const links = { find: () => ({ limit() { return this; }, toArray: async () => [{ tenantId: "tenant-1", subjectId: "student-subject", studentResourceId: "student-1", status: "ACTIVE", linkedAt: now, linkedBy: "registrar-1" }] }) };
  const assignments = { find: filter => { calls.assignmentFilters.push(filter); return cursor([assignment]); } };
  const submissions = { find: () => cursor([]) };
  const collections = { forCollection: name => ({
    tenant_resource_registry: resources,
    tenant_memberships: memberships,
    tenant_student_identity_links: links,
    learning_assignments: assignments,
    learning_submissions: submissions
  })[name] };
  const service = new LearningService(
    { withTransaction: operation => operation({}) },
    { require: () => ({ tenantId: "tenant-1", subjectId: "student-subject" }) },
    { assertCurrentAllowed: () => undefined },
    { append: async () => "event-1" },
    collections
  );
  return { service, calls };
}

test("student assignment discovery excludes assignments from inactive course offerings", async () => {
  const { service, calls } = harness({ activeOffering: false });
  const result = await service.listMyAssignments();
  assert.deepEqual(result, { items: [], limit: 200 });
  assert.deepEqual(calls.offeringFilters, [{
    resourceType: "course_offering", resourceId: { $in: ["offering-1"] }, status: "active"
  }]);
  assert.equal(calls.assignmentFilters.length, 0);
});

test("student assignment discovery queries only verified active enrolled offerings", async () => {
  const { service, calls } = harness({ activeOffering: true });
  const result = await service.listMyAssignments();
  assert.deepEqual(result.items.map(item => item._id), ["assignment-1"]);
  assert.deepEqual(calls.assignmentFilters, [{
    courseOfferingId: { $in: ["offering-1"] }, status: { $in: ["published", "closed"] }
  }]);
});
