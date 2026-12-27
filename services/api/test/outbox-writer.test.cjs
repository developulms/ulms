const test = require("node:test");
const assert = require("node:assert/strict");
const { TenantContextService } = require("../dist/tenancy/tenant-context.service");
const { OutboxWriter } = require("../dist/events/outbox-writer");

function setup() {
  let inserted;
  let activityInserted;
  let requestedCollection;
  const context = new TenantContextService();
  const collections = {
    forCollection: (name) => {
      requestedCollection = name;
      return {
        insertOne: async (record, session) => {
          assert.equal(record.tenantId, context.tenantId);
          if (name === "tenant_activity_events") activityInserted = { record, session };
          else inserted = { record, session };
          return { acknowledged: true, insertedId: record._id };
        }
      };
    }
  };
  return {
    writer: new OutboxWriter(context, collections),
    context,
    session: { hasEnded: false, inTransaction: () => true },
    getInserted: () => inserted,
    getActivityInserted: () => activityInserted,
    getRequestedCollection: () => requestedCollection
  };
}

test("outbox writer uses the tenant-scoped collection boundary and requires a transaction session", async () => {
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

  assert.equal(fixture.getRequestedCollection(), "outbox_events");
  assert.equal(fixture.getInserted().record.tenantId, "university-a");
  assert.equal(fixture.getInserted().record.status, "pending");
  assert.equal(fixture.getInserted().record.attempts, 0);
  assert.equal(fixture.getInserted().session, fixture.session);
  assert.equal(fixture.getActivityInserted().record.subjectId, "staff-1");
  assert.equal(fixture.getActivityInserted().record.eventType, "academic.grade.recorded");
  assert.equal(fixture.getActivityInserted().record.aggregateId, "grade-1");
  assert.equal(Object.hasOwn(fixture.getActivityInserted().record, "payload"), false);
  assert.equal(fixture.getActivityInserted().session, fixture.session);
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

test("outbox writer rejects malformed and oversized aggregate identifiers before insertion", async () => {
  const fixture = setup();
  const base = {
    eventType: "academic.grade.recorded",
    schemaVersion: 1,
    aggregateType: "grade",
    aggregateId: "grade-1",
    payload: {}
  };
  const invalidEvents = [
    { ...base, aggregateType: "" },
    { ...base, aggregateType: " grade" },
    { ...base, aggregateType: "x".repeat(129) },
    { ...base, aggregateType: 42 },
    { ...base, aggregateId: "" },
    { ...base, aggregateId: " grade-1 " },
    { ...base, aggregateId: "x".repeat(257) },
    { ...base, aggregateId: null }
  ];

  await fixture.context.run({ tenantId: "university-a", subjectId: "staff-1" }, async () => {
    for (const event of invalidEvents) {
      await assert.rejects(fixture.writer.append(event, fixture.session));
    }
  });
  assert.equal(fixture.getInserted(), undefined);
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

test("outbox writer rejects accessors and hidden or symbol properties without invoking getters", async () => {
  const fixture = setup();
  let getterInvoked = false;
  const accessorPayload = {};
  Object.defineProperty(accessorPayload, "secret", {
    enumerable: true,
    get() {
      getterInvoked = true;
      return "must-not-be-read";
    }
  });
  const hiddenPayload = {};
  Object.defineProperty(hiddenPayload, "secret", { value: "hidden", enumerable: false });
  const symbolPayload = { visible: true };
  symbolPayload[Symbol("hidden")] = "not-json";
  const hiddenArray = [];
  Object.defineProperty(hiddenArray, "0", { value: "hidden", enumerable: false });
  hiddenArray.length = 1;

  await fixture.context.run({ tenantId: "university-a", subjectId: "staff-1" }, async () => {
    for (const payload of [accessorPayload, hiddenPayload, symbolPayload, { values: hiddenArray }]) {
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
  assert.equal(getterInvoked, false);
  assert.equal(fixture.getInserted(), undefined);
});

test("outbox writer accounts for JSON escaping before allocating an oversized serialized payload", async () => {
  const fixture = setup();
  // Each NUL is one UTF-8 byte in memory but expands to six bytes in JSON.
  const escapedExpansion = { data: "\u0000".repeat(50_000) };

  await fixture.context.run({ tenantId: "university-a", subjectId: "staff-1" }, async () => {
    await assert.rejects(
      fixture.writer.append({
        eventType: "academic.grade.recorded",
        schemaVersion: 1,
        aggregateType: "grade",
        aggregateId: "grade-1",
        payload: escapedExpansion
      }, fixture.session),
      /256 KiB/
    );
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

test("outbox writer rejects arrays with custom prototypes, including nested payload arrays", async () => {
  const fixture = setup();
  const customPrototype = Object.create(Array.prototype);
  const customArray = ["not-native"];
  Object.setPrototypeOf(customArray, customPrototype);

  await fixture.context.run({ tenantId: "university-a", subjectId: "staff-1" }, async () => {
    for (const payload of [{ values: customArray }, customArray]) {
      await assert.rejects(
        fixture.writer.append({
          eventType: "academic.grade.recorded",
          schemaVersion: 1,
          aggregateType: "grade",
          aggregateId: "grade-1",
          payload
        }, fixture.session),
        /native Array prototype/
      );
    }
  });
  assert.equal(fixture.getInserted(), undefined);
});

test("outbox writer accepts aggregate identifiers at the documented database limits", async () => {
  const fixture = setup();
  const aggregateType = "t".repeat(128);
  const aggregateId = "i".repeat(256);

  await fixture.context.run({ tenantId: "university-a", subjectId: "staff-1" }, async () => {
    await fixture.writer.append({
      eventType: "academic.grade.recorded",
      schemaVersion: 1,
      aggregateType,
      aggregateId,
      payload: {}
    }, fixture.session);
  });

  assert.equal(fixture.getInserted().record.aggregateType, aggregateType);
  assert.equal(fixture.getInserted().record.aggregateId, aggregateId);
});


test("outbox writer rejects Proxy-backed event envelopes and payload values before reflection", async () => {
  const fixture = setup();
  const base = {
    eventType: "academic.grade.recorded", schemaVersion: 1,
    aggregateType: "grade", aggregateId: "grade-1", payload: { gradeId: "grade-1" }
  };
  let invoked = false;
  const hostileEvent = new Proxy(base, {
    getPrototypeOf() { invoked = true; throw new Error("event prototype trap"); },
    ownKeys() { invoked = true; throw new Error("event keys trap"); },
    get() { invoked = true; throw new Error("event getter trap"); }
  });
  const revokedEvent = Proxy.revocable(base, {});
  revokedEvent.revoke();
  const hostilePayload = new Proxy({ gradeId: "grade-1" }, {
    getPrototypeOf() { invoked = true; throw new Error("payload prototype trap"); },
    ownKeys() { invoked = true; throw new Error("payload keys trap"); }
  });
  const revokedPayload = Proxy.revocable({ gradeId: "grade-1" }, {});
  revokedPayload.revoke();
  const hostileArray = new Proxy(["grade-1"], {
    getPrototypeOf() { invoked = true; throw new Error("array prototype trap"); }
  });
  const revokedArray = Proxy.revocable(["grade-1"], {});
  revokedArray.revoke();

  await fixture.context.run({ tenantId: "university-a", subjectId: "staff-1" }, async () => {
    await assert.rejects(fixture.writer.append(hostileEvent, fixture.session), /ordinary data record/);
    await assert.rejects(fixture.writer.append(revokedEvent.proxy, fixture.session), /ordinary data record/);
    for (const payload of [hostilePayload, revokedPayload.proxy, { values: hostileArray }, { values: revokedArray.proxy }]) {
      await assert.rejects(fixture.writer.append({ ...base, payload: payload.values ? payload : payload }, fixture.session));
    }
  });
  assert.equal(invoked, false);
  assert.equal(fixture.getInserted(), undefined);
});
