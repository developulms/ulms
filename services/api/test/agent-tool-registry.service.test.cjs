const test = require("node:test");
const assert = require("node:assert/strict");
const { TenantContextService } = require("../dist/tenancy/tenant-context.service");
const { AgentToolRegistryService } = require("../dist/agent/agent-tool-registry.service");

function fixture() {
  const tenantContext = new TenantContextService();
  const calls = [];
  const events = [];
  const courses = {
    async listCourses(status, limit) {
      calls.push({ status, limit });
      return {
        limit,
        items: [{
          _id: "course-1",
          tenantId: "tenant-a",
          code: "CS101",
          title: "Introduction to Computing",
          credits: 3,
          status: "active",
          departmentId: "department-a",
          createdBy: "staff-a",
          updatedAt: new Date("2026-12-17T10:00:00.000Z")
        }]
      };
    }
  };
  const mongo = { async withTransaction(operation) { return operation({}); } };
  const outbox = { async append(event) { events.push(event); } };
  return {
    service: new AgentToolRegistryService(courses, tenantContext, mongo, outbox),
    tenantContext, calls, events
  };
}

test("agent tool registry exposes only the explicitly registered read-only academic tool", () => {
  const f = fixture();
  const tools = f.service.listTools();
  assert.equal(tools.length, 1);
  assert.equal(tools[0].id, "academic.courses.list");
  assert.equal(tools[0].sideEffect, false);
  assert.equal(tools[0].inputSchema.additionalProperties, false);
});

test("academic course tool validates input and delegates to the domain authorization boundary", async () => {
  const f = fixture();
  const result = await f.tenantContext.run({ tenantId: "tenant-a", subjectId: "staff-a" }, () =>
    f.service.execute("academic.courses.list", { status: "active", limit: 25 })
  );
  assert.deepEqual(f.calls, [{ status: "active", limit: 25 }]);
  assert.deepEqual(result.items[0], {
    id: "course-1",
    code: "CS101",
    title: "Introduction to Computing",
    credits: 3,
    status: "active",
    departmentId: "department-a",
    updatedAt: "2026-12-17T10:00:00.000Z"
  });
  assert.equal("tenantId" in result.items[0], false);
  assert.equal("createdBy" in result.items[0], false);
  assert.equal(f.events[0].eventType, "agent.tool.executed");
  assert.equal(f.events[0].payload.tenantId, "tenant-a");
  assert.equal(f.events[0].payload.actorSubjectId, "staff-a");
  assert.equal(f.events[0].payload.resultCount, 1);
});

test("academic course tool rejects unknown tools, extra properties and invalid bounds", async () => {
  const f = fixture();
  await assert.rejects(f.service.execute("academic.grades.release", {}), /not registered/);
  await assert.rejects(f.service.execute("academic.courses.list", { status: "active", tenantId: "tenant-b" }), /unsupported/);
  await assert.rejects(f.service.execute("academic.courses.list", { status: "deleted" }), /status filter/);
  await assert.rejects(f.service.execute("academic.courses.list", { limit: 101 }), /between 1 and 100/);
  assert.equal(f.calls.length, 0);
  assert.equal(f.events.length, 0);
});

test("academic course tool rejects accessors and symbol properties without evaluating getters", async () => {
  const f = fixture();
  let getterCalled = false;
  const accessorInput = {};
  Object.defineProperty(accessorInput, "status", {
    enumerable: true,
    get() { getterCalled = true; throw new Error("getter must not run"); }
  });
  await assert.rejects(f.service.execute("academic.courses.list", accessorInput), /enumerable JSON data values/);
  const symbolInput = { status: "active" };
  symbolInput[Symbol("unexpected")] = "value";
  await assert.rejects(f.service.execute("academic.courses.list", symbolInput), /unsupported properties/);
  assert.equal(getterCalled, false);
  assert.equal(f.calls.length, 0);
});
