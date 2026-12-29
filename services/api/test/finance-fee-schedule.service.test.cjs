const test = require("node:test");
const assert = require("node:assert/strict");
const { TenantContextService } = require("../dist/tenancy/tenant-context.service");
const { AuthorizationService } = require("../dist/authorization/authorization.service");
const { TenantMongoCollection } = require("../dist/tenancy/tenant-mongo-collection");
const { FeeScheduleService } = require("../dist/finance/fee-schedule.service");

const tenantId = "university-a";
const subjectId = "finance-author";
const permissions = ["finance.fee-schedule.read", "finance.fee-schedule.create", "finance.fee-schedule.publish", "finance.fee-schedule.retire"];
const principal = { subjectId, tenantIds: [tenantId], activeTenantId: tenantId, roles: ["finance-manager"], permissions };
const session = { id: "finance-transaction" };
const input = () => ({
  programId: "program-2027", termId: "calendar-2027:SPRING", currency: "EUR",
  effectiveFrom: "2027-01-01", effectiveTo: "2027-05-31",
  lines: [{ code: "TUITION", description: "Tuition fee", amountMinor: 125000, dueOffsetDays: 0, refundable: false }]
});

function setup() {
  const context = new TenantContextService();
  const calls = { filters: [], inserts: [], updates: [], events: [], transactions: [] };
  const documents = {
    tenant_resource_registry: [{ _id: "resource-1", tenantId, resourceType: "academic_program", resourceId: "program-2027", displayName: "Programme 2027", status: "active" }],
    academic_calendars: [{ _id: "calendar-2027", tenantId, status: "published", terms: [{ code: "SPRING", startDate: new Date("2027-01-01T00:00:00.000Z"), endDate: new Date("2027-06-30T23:59:59.999Z"), status: "scheduled" }] }],
    finance_fee_schedules: []
  };
  const rawCollections = new Map();
  for (const [name, rows] of Object.entries(documents)) {
    rawCollections.set(name, {
      findOne: async (filter, options) => {
        calls.filters.push({ name, filter, options });
        return rows.find(row => Object.entries(filter).every(([key, value]) => row[key] === value)) ?? null;
      },
      insertOne: async (document, options) => {
        calls.inserts.push({ name, document, options });
        rows.push(document);
        return { acknowledged: true, insertedId: document._id };
      },
      updateOne: async (filter, update, options) => {
        calls.updates.push({ name, filter, update, options });
        const row = rows.find(item => Object.entries(filter).every(([key, value]) => item[key] instanceof Date && value instanceof Date ? item[key].getTime() === value.getTime() : item[key] === value));
        if (!row) return { matchedCount: 0, modifiedCount: 0 };
        Object.assign(row, update.$set ?? {});
        return { matchedCount: 1, modifiedCount: 1 };
      },
      find: (filter, options) => {
        calls.filters.push({ name, filter, options });
        return { sort() { return this; }, limit() { return this; }, async toArray() { return rows.filter(row => Object.entries(filter).every(([key,value]) => row[key] === value)); } };
      }
    });
  }
  const factory = { forCollection(name) { return new TenantMongoCollection(rawCollections.get(name), context); } };
  const mongo = { withTransaction: async operation => { calls.transactions.push(session); return operation(session); } };
  const outbox = { append: async (event, activeSession) => { calls.events.push({ event, session: activeSession }); } };
  const authorization = new AuthorizationService(context);
  const service = new FeeScheduleService(mongo, context, authorization, outbox, factory);
  return { context, calls, documents, service };
}

test("creates a tenant-scoped draft against an active programme and published term, atomically emitting outbox event", async () => {
  const { context, calls, documents, service } = setup();
  const result = await context.run({ tenantId, subjectId, principal }, () => service.create(input()));
  assert.equal(result.tenantId, tenantId);
  assert.equal(result.status, "draft");
  assert.equal(result.version, 1);
  assert.equal(result.totalMinor, 125000);
  assert.equal(result._id, result.scheduleId);
  assert.equal(documents.finance_fee_schedules.length, 1);
  assert.equal(calls.transactions.length, 1);
  assert.equal(calls.inserts[0].options.session, session);
  assert.equal(calls.events[0].session, session);
  assert.equal(calls.events[0].event.eventType, "finance.fee-schedule.created");
  assert.ok(calls.filters.every(call => call.filter.tenantId === tenantId));
});

test("rejects inactive programme and invalid calendar term without persisting", async () => {
  const { context, calls, documents, service } = setup();
  documents.tenant_resource_registry[0].status = "inactive";
  await assert.rejects(context.run({ tenantId, subjectId, principal }, () => service.create(input())), /active academic programme/);
  documents.tenant_resource_registry[0].status = "active";
  await assert.rejects(context.run({ tenantId, subjectId, principal }, () => service.create({ ...input(), termId: "calendar-2027:UNKNOWN" })), /academic term/);
  assert.equal(documents.finance_fee_schedules.length, 0);
  assert.equal(calls.events.length, 0);
});

test("publishes only with a different approver and uses tenant/version/updatedAt optimistic concurrency", async () => {
  const { context, calls, documents, service } = setup();
  const draft = await context.run({ tenantId, subjectId, principal }, () => service.create(input()));
  const approver = { subjectId: "finance-approver", tenantIds: [tenantId], activeTenantId: tenantId,
    roles: ["finance-approver"], permissions };
  const published = await context.run({ tenantId, subjectId: "finance-approver", principal: approver }, () =>
    service.publish(draft.scheduleId, { expectedVersion: 1, expectedUpdatedAt: draft.updatedAt.toISOString() }));
  assert.equal(published.status, "published");
  assert.equal(published.version, 2);
  assert.equal(documents.finance_fee_schedules[0].tenantId, tenantId);
  assert.equal(calls.updates.length, 1);
  assert.equal(calls.updates[0].filter.tenantId, tenantId);
  assert.equal(calls.updates[0].filter.version, 1);
  assert.equal(calls.updates[0].options.session, session);
  assert.equal(calls.events.at(-1).event.eventType, "finance.fee-schedule.published");
  assert.equal(calls.events.at(-1).session, session);
});

test("rejects stale schedule versions and keeps another tenant's record invisible", async () => {
  const { context, documents, service } = setup();
  const draft = await context.run({ tenantId, subjectId, principal }, () => service.create(input()));
  await assert.rejects(context.run({ tenantId, subjectId, principal }, () =>
    service.publish(draft.scheduleId, { expectedVersion: 9, expectedUpdatedAt: draft.updatedAt.toISOString() })), /changed/);
  const otherTenant = { ...documents.finance_fee_schedules[0], tenantId: "university-b" };
  documents.finance_fee_schedules.push(otherTenant);
  const rows = await context.run({ tenantId, subjectId, principal }, () => service.list({}));
  assert.equal(rows.items.some(row => row.tenantId === "university-b"), false);
});

test("requires explicit fee-schedule permissions at the service boundary", async () => {
  const { context, service } = setup();
  const denied = { subjectId, tenantIds: [tenantId], activeTenantId: tenantId, roles: ["student"], permissions: [] };
  await assert.rejects(context.run({ tenantId, subjectId, principal: denied }, () => service.list({})), /lacks a required permission/);
});
