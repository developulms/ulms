const test = require("node:test");
const assert = require("node:assert/strict");
const { Buffer } = require("node:buffer");
const { TenantContextService } = require("../dist/tenancy/tenant-context.service");
const { ActivityService } = require("../dist/activity/activity.service");

function row(id, occurredAt) {
  return {
    _id: id, tenantId: "tenant-a", subjectId: "subject-a",
    eventType: "academic.grade.recorded", aggregateType: "grade",
    aggregateId: "grade-" + id, occurredAt: new Date(occurredAt)
  };
}

function fixture(rows = [row("event-1", "2026-12-16T10:00:00.000Z")]) {
  const context = new TenantContextService();
  let query;
  let sort;
  let limit;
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
  assert.equal(f.limit, 11);
  assert.deepEqual(result, {
    items: [{
      eventId: "event-1", eventType: "academic.grade.recorded",
      aggregateType: "grade", aggregateId: "grade-event-1",
      occurredAt: "2026-12-16T10:00:00.000Z"
    }],
    limit: 10,
    nextCursor: null
  });
  assert.equal(JSON.stringify(result).includes("tenant-a"), false);
});

test("activity cursor pagination uses a stable timestamp and event-id boundary", async () => {
  const first = row("event-2", "2026-12-16T10:00:00.000Z");
  const second = row("event-1", "2026-12-16T10:00:00.000Z");
  const firstPage = fixture([first, second]);
  const result = await firstPage.context.run(
    { tenantId: "tenant-a", subjectId: "subject-a" },
    () => firstPage.service.listMine("1")
  );
  assert.equal(result.items.length, 1);
  assert.equal(result.items[0].eventId, "event-2");
  assert.equal(firstPage.limit, 2);
  assert.ok(result.nextCursor);
  const decoded = JSON.parse(Buffer.from(result.nextCursor, "base64url").toString("utf8"));
  assert.deepEqual(decoded, { occurredAt: "2026-12-16T10:00:00.000Z", eventId: "event-2" });

  const secondPage = fixture([second]);
  const next = await secondPage.context.run(
    { tenantId: "tenant-a", subjectId: "subject-a" },
    () => secondPage.service.listMine("1", result.nextCursor)
  );
  assert.deepEqual(secondPage.query, {
    subjectId: "subject-a",
    $or: [
      { occurredAt: { $lt: new Date("2026-12-16T10:00:00.000Z") } },
      { occurredAt: new Date("2026-12-16T10:00:00.000Z"), _id: { $lt: "event-2" } }
    ]
  });
  assert.equal(next.items[0].eventId, "event-1");
  assert.equal(next.nextCursor, null);
});

test("activity feed rejects unbounded or malformed page sizes and cursors", async () => {
  const f = fixture();
  await f.context.run({ tenantId: "tenant-a", subjectId: "subject-a" }, async () => {
    for (const limit of ["0", "51", "-1", "1.5", "999", "abc"]) {
      await assert.rejects(f.service.listMine(limit), /Activity page size/);
    }
    const cursorFor = value => Buffer.from(JSON.stringify(value), "utf8").toString("base64url");
    const nonCanonical = cursorFor({ occurredAt: "2026-12-16T10:00:00.000Z", eventId: "event-1" }) + "=";
    for (const cursor of [
      "", "not-base64!", "e30",
      "eyJvY2N1cnJlZEF0IjoiYmFkIiwiZXZlbnRJZCI6ImV2ZW50LTEifQ",
      nonCanonical,
      cursorFor({ occurredAt: "2026-12-16T10:00:00.000Z", eventId: "event-1", tenantId: "tenant-b" }),
      cursorFor({ occurredAt: "2026-12-16T10:00:00.000Z", eventId: " event-1" }),
      cursorFor({ occurredAt: "2026-12-16T10:00:00.000Z", eventId: "event-\u00001" })
    ]) {
      await assert.rejects(f.service.listMine("10", cursor), /Activity cursor is invalid/);
    }
  });
});

test("activity feed requires an authenticated tenant context", async () => {
  const f = fixture();
  await assert.rejects(f.service.listMine(), /Tenant context is required/);
});
