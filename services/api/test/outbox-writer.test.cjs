const test = require("node:test");
const assert = require("node:assert/strict");
const { TenantContextService } = require("../dist/tenancy/tenant-context.service");
const { OutboxWriter } = require("../dist/events/outbox-writer");

function setup() {
  let inserted;
  const mongo = {
    db: {
      collection: (name) => {
        assert.equal(name, "outbox_events");
        return { insertOne: async (record, options) => { inserted = { record, options }; } };
      }
    }
  };
  const context = new TenantContextService();
  return {
    writer: new OutboxWriter(mongo, context),
    context,
    session: { hasEnded: false, inTransaction: () => true },
    getInserted: () => inserted
  };
}

test("outbox writer derives tenant from trusted context and requires a transaction session", async () => {
  const fixture = setup();

  await fixture.context.run({ tenantId: "university-a", subjectId: "staff-1" }, async () => {
    await assert.rejects(
      fixture.writer.append({ eventType: "academic.grade.recorded", schemaVersion: 1, aggregateType: "grade", aggregateId: "grade-1", payload: {} }),
      /live MongoDB transaction session is required/
    );
    await fixture.writer.append({
      eventType: "academic.grade.recorded",
      schemaVersion: 1,
      aggregateType: "grade",
      aggregateId: "grade-1",
      payload: { gradeId: "grade-1" }
    }, fixture.session);
  });

  const inserted = fixture.getInserted();
  assert.equal(inserted.record.tenantId, "university-a");
  assert.equal(inserted.record.status, "pending");
  assert.equal(inserted.record.attempts, 0);
  assert.equal(inserted.options.session, fixture.session);
});

test("outbox writer rejects a session that is not inside a transaction", async () => {
  const fixture = setup();

  await fixture.context.run({ tenantId: "university-a", subjectId: "staff-1" }, async () => {
    await assert.rejects(
      fixture.writer.append({
        eventType: "academic.grade.recorded",
        schemaVersion: 1,
        aggregateType: "grade",
        aggregateId: "grade-1",
        payload: {}
      }, { hasEnded: false, inTransaction: () => false }),
      /live MongoDB transaction session is required/
    );
  });
});

test("outbox writer stores an immutable snapshot isolated from caller mutation", async () => {
  const fixture = setup();
  const payload = { grade: { value: 87 }, tags: ["moderated", "published"] };

  await fixture.context.run({ tenantId: "university-a", subjectId: "staff-1" }, async () => {
    await fixture.writer.append({
      eventType: "academic.grade.recorded",
      schemaVersion: 1,
      aggregateType: "grade",
      aggregateId: "grade-1",
      payload
    }, fixture.session);
  });

  payload.grade.value = 0;
  payload.tags.push("tampered");
  const saved = fixture.getInserted().record.payload;
  assert.equal(saved.grade.value, 87);
  assert.deepEqual(saved.tags, ["moderated", "published"]);
  assert.equal(Object.isFrozen(saved), true);
  assert.equal(Object.isFrozen(saved.grade), true);
  assert.equal(Object.isFrozen(saved.tags), true);
});

test("outbox writer rejects non-JSON values, cycles, sparse arrays and prototype-sensitive keys", async () => {
  const fixture = setup();
  const cyclic = {};
  cyclic.self = cyclic;
  const sparse = [];
  sparse[1] = "missing-zero";

  const invalidPayloads = [
    { value: undefined },
    { value: Number.NaN },
    { value: Number.POSITIVE_INFINITY },
    { value: new Date() },
    { value: () => "not-json" },
    cyclic,
    { values: sparse },
    JSON.parse('{"__proto__":{"polluted":true}}')
  ];

  await fixture.context.run({ tenantId: "university-a", subjectId: "staff-1" }, async () => {
    for (const payload of invalidPayloads) {
      await assert.rejects(
        fixture.writer.append({
          eventType: "academic.grade.recorded",
          schemaVersion: 1,
          aggregateType: "grade",
          aggregateId: "grade-1",
          payload
        }, fixture.session)
      );
    }
  });
  assert.equal(fixture.getInserted(), undefined);
});

test("outbox writer rejects payloads beyond structural and byte limits", async () => {
  const fixture = setup();
  const tooLarge = { data: "x".repeat(256 * 1024) };
  const tooDeep = {};
  let cursor = tooDeep;
  for (let index = 0; index < 35; index += 1) {
    cursor.next = {};
    cursor = cursor.next;
  }

  await fixture.context.run({ tenantId: "university-a", subjectId: "staff-1" }, async () => {
    for (const payload of [tooLarge, tooDeep]) {
      await assert.rejects(
        fixture.writer.append({
          eventType: "academic.grade.recorded",
          schemaVersion: 1,
          aggregateType: "grade",
          aggregateId: "grade-1",
          payload
        }, fixture.session)
      );
    }
  });
  assert.equal(fixture.getInserted(), undefined);
});
