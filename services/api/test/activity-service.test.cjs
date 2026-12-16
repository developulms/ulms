const test = require("node:test");
const assert = require("node:assert/strict");
const { TenantContextService } = require("../dist/tenancy/tenant-context.service");
const { ActivityService } = require("../dist/activity/activity.service");

function fixture() {
  const context = new TenantContextService();
  let query;
  let sort;
  let limit;
  const rows = [{
    _id: "event-1", tenantId: "tenant-a", subjectId: "subject-a",
    eventType: "academic.grade.recorded", aggregateType: "grade",
    aggregateId: "grade-1", occurredAt: new Date("2026-12-16T10:00:00.000Z")
  }];
  const cursor = {
    sort(value) { sort = value; return this; },
    limit(value) { limit = value; return this; },
    async toArray() { return rows; }
  };
  const collections = {
    forCollection(name) {
      assert.equal(name, "tenant_activity_events");
      return { find(filter) { query = filter; return cursor; } };
    }
  };
  return {
    service: new ActivityService(context, collections),
    context,
    get query() { return query; },
    get sort() { return sort; },
    get limit() { return limit; }
  };
}

test("activity feed returns only the authenticated subject's bounded tenant activity", async () => {
  const f = fixture();
  const result = await f.context.run({ tenantId: "tenant-a", subjectId: "subject-a" }, () => f.service.listMine("10"));
  assert.deepEqual(f.query, { subjectId: "subject-a" });
  assert.deepEqual(f.sort, { occurredAt: -1, _id: -1 });
  assert.equal(f.limit, 10);
  assert.deepEqual(result, {
    items: [{
      eventId: "event-1", eventType: "academic.grade.recorded",
      aggregateType: "grade", aggregateId: "grade-1",
      occurredAt: "2026-12-16T10:00:00.000Z"
    }],
    limit: 10
  });
  assert.equal(JSON.stringify(result).includes("tenant-a"), false);
});

test("activity feed rejects unbounded or malformed page sizes", async () => {
  const f = fixture();
  await f.context.run({ tenantId: "tenant-a", subjectId: "subject-a" }, async () => {
    for (const limit of ["0", "51", "-1", "1.5", "999", "abc"]) {
      await assert.rejects(f.service.listMine(limit), /Activity page size/);
    }
  });
});

test("activity feed requires an authenticated tenant context", async () => {
  const f = fixture();
  await assert.rejects(f.service.listMine(), /Tenant context is required/);
});
