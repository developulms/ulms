const test = require("node:test");
const assert = require("node:assert/strict");
const { TenantDemoFixtureService } = require("../dist/tenant-demo-fixtures/tenant-demo-fixture.service");

const datasetId = "123e4567-e89b-42d3-a456-426614174000";
const validDataset = () => ({
  datasetId,
  name: "Synthetic academic fixture",
  description: "Isolated test data only.",
  environment: "TEST",
  enabled: true,
  hidden: false,
  records: [{
    fixtureId: "demo-student-01",
    entityType: "student",
    demoOnly: true,
    displayName: "Synthetic Student 01",
    attributes: { studentCode: "DEMO-001", programme: "Computer Science", active: true }
  }]
});

function setup({ stored = validDataset(), allowed = true } = {}) {
  const calls = { findOne: [], outbox: [], authorization: [] };
  const mongo = {
    db: { collection: () => ({ findOne: async (filter, options) => {
      calls.findOne.push({ filter, options });
      return stored;
    } }) },
    withTransaction: async callback => callback({ session: true })
  };
  const context = {
    tenantId: "university-a",
    subjectId: "subject-123",
    principal: { subjectId: "subject-123", tenantIds: ["university-a"], permissions: ["demo_data.consume"] }
  };
  const tenantContext = { require: () => context };
  const authorization = { assertCurrentAllowed: (...args) => {
    calls.authorization.push(args);
    if (!allowed) throw new Error("denied");
  } };
  const outbox = { append: async (event, session) => {
    calls.outbox.push({ event, session });
    return "event-123";
  } };
  return { service: new TenantDemoFixtureService(mongo, tenantContext, authorization, outbox), calls };
}

test("consumes only enabled, visible TEST/SANDBOX data under verified tenant authorization", async () => {
  const { service, calls } = setup();
  const result = await service.consume(datasetId, "request-123");
  assert.equal(result.datasetId, datasetId);
  assert.equal(result.records[0].demoOnly, true);
  assert.equal(calls.findOne.length, 1);
  assert.deepEqual(calls.findOne[0].filter, {
    datasetId, enabled: true, hidden: false, environment: { $in: ["TEST", "SANDBOX"] }
  });
  assert.equal(calls.authorization.length, 1);
  assert.equal(calls.authorization[0][0].tenantId, "university-a");
  assert.equal(calls.outbox.length, 1);
  assert.equal(calls.outbox[0].event.eventType, "security.demo_data.consumed");
  assert.equal(calls.outbox[0].event.payload.actorSubjectId, "subject-123");
  assert.equal(calls.outbox[0].event.payload.outcome, "SUCCESS");
});

test("denies missing, disabled or hidden datasets and records the denial", async () => {
  const { service, calls } = setup({ stored: null });
  assert.equal(await service.consume(datasetId), null);
  assert.equal(calls.outbox[0].event.eventType, "security.demo_data.consumption_denied");
  assert.equal(calls.outbox[0].event.payload.outcome, "DENIED");
});

test("denies production fixture consumption without reading synthetic data", async () => {
  const previous = process.env.NODE_ENV;
  process.env.NODE_ENV = "production";
  try {
    const { service, calls } = setup();
    assert.equal(await service.consume(datasetId), null);
    assert.equal(calls.findOne.length, 0);
    assert.equal(calls.authorization.length, 0);
    assert.equal(calls.outbox[0].event.payload.outcome, "DENIED");
  } finally {
    if (previous === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previous;
  }
});

test("denies when the tenant policy evaluator rejects the fixture", async () => {
  const { service, calls } = setup({ allowed: false });
  assert.equal(await service.consume(datasetId), null);
  assert.equal(calls.outbox[0].event.payload.outcome, "DENIED");
});

test("rejects malformed or unsafe persisted fixture manifests", async () => {
  const unsafe = validDataset();
  unsafe.records[0].attributes = { password: "must-not-escape" };
  const { service, calls } = setup({ stored: unsafe });
  assert.equal(await service.consume(datasetId), null);
  assert.equal(calls.authorization.length, 0);
  assert.equal(calls.outbox[0].event.payload.outcome, "DENIED");
});

test("rejects malformed dataset identifiers without querying MongoDB", async () => {
  const { service, calls } = setup();
  assert.equal(await service.consume("../other-tenant"), null);
  assert.equal(calls.findOne.length, 0);
  assert.equal(calls.outbox[0].event.aggregateId, "invalid-dataset");
  assert.equal(calls.outbox[0].event.payload.outcome, "DENIED");
});
