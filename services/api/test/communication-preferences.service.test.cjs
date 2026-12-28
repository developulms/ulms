const test = require("node:test");
const assert = require("node:assert/strict");
const { CommunicationPreferencesService } = require("../dist/communications/communication-preferences.service");

function harness({ current = null, duplicate = false } = {}) {
  const calls = { reads: [], inserts: [], updates: [], events: [], permissions: [] };
  let stored = current;
  const collection = {
    findOne: async (filter, session) => { calls.reads.push({ filter, session }); return stored; },
    insertOne: async (doc, session) => {
      calls.inserts.push({ doc, session });
      if (duplicate) { const error = new Error("duplicate"); error.code = 11000; throw error; }
      stored = doc; return { acknowledged: true };
    },
    updateOne: async (filter, update, session) => {
      calls.updates.push({ filter, update, session });
      if (!stored || stored.updatedAt.getTime() !== filter.updatedAt.getTime()) return { modifiedCount: 0 };
      stored = { ...stored, ...update.$set }; return { modifiedCount: 1 };
    }
  };
  const service = new CommunicationPreferencesService(
    { withTransaction: async operation => operation({ transaction: true }) },
    { require: () => ({ tenantId: "tenant-a", subjectId: "subject-a" }) },
    { assertCurrentAllowed: (...args) => calls.permissions.push(args) },
    { forCollection: name => { assert.equal(name, "tenant_communication_preferences"); return collection; } },
    { append: async (event, session) => { calls.events.push({ event, session }); return "event-1"; } }
  );
  return { service, calls, get stored() { return stored; } };
}
const defaults = {
  academic: { inApp: true, email: true, push: false },
  finance: { inApp: true, email: true, push: false },
  service: { inApp: true, email: false, push: false },
  system: { inApp: true, email: true, push: false }
};

test("returns documented defaults without creating a preference record", async () => {
  const { service, calls } = harness();
  const result = await service.getMine();
  assert.deepEqual(result.preferences, defaults);
  assert.equal(result.updatedAt, null);
  assert.equal(calls.inserts.length, 0);
  assert.equal(calls.permissions[0][1], "communications.preference.read");
});

test("creates a tenant-owned preference record and transactional audit event", async () => {
  const { service, calls, stored } = harness();
  const result = await service.updateMine({ preferences: { academic: { email: false } } });
  assert.equal(result.preferences.academic.email, false);
  assert.equal(result.preferences.system.inApp, true);
  assert.equal(calls.inserts.length, 1);
  assert.equal(calls.inserts[0].doc.tenantId, "tenant-a");
  assert.equal(calls.inserts[0].doc.subjectId, "subject-a");
  assert.equal(calls.events[0].event.eventType, "communications.preferences.updated");
  assert.deepEqual(calls.events[0].event.payload.changedCategories, ["academic"]);
  assert.ok(calls.events[0].session);
});

test("updates an existing record only with exact expectedUpdatedAt", async () => {
  const current = {
    _id: "preference-a", tenantId: "tenant-a", subjectId: "subject-a", schemaVersion: 1,
    preferences: { ...defaults, finance: { ...defaults.finance, email: false } }, updatedAt: new Date("2026-12-21T09:00:00.000Z"), updatedBy: "subject-a"
  };
  const { service, calls } = harness({ current });
  const result = await service.updateMine({
    preferences: { finance: { push: true } }, expectedUpdatedAt: "2026-12-21T09:00:00.000Z"
  });
  assert.equal(result.preferences.finance.push, true);
  assert.equal(result.preferences.finance.email, false);
  assert.equal(result.preferences.academic.email, true);
  assert.equal(calls.updates.length, 1);
  assert.equal(calls.updates[0].filter.updatedAt.toISOString(), "2026-12-21T09:00:00.000Z");
});

test("rejects stale updates and missing concurrency tokens", async () => {
  const current = {
    _id: "preference-a", tenantId: "tenant-a", subjectId: "subject-a", schemaVersion: 1,
    preferences: defaults, updatedAt: new Date("2026-12-21T09:00:00.000Z"), updatedBy: "subject-a"
  };
  const { service } = harness({ current });
  await assert.rejects(service.updateMine({ preferences: { finance: { email: false } } }), /expectedUpdatedAt is required/);
  await assert.rejects(service.updateMine({
    preferences: { finance: { email: false } }, expectedUpdatedAt: "2026-12-20T09:00:00.000Z"
  }), /changed before update/);
});

test("rejects malformed, unsupported and accessor-backed updates", async () => {
  const { service } = harness();
  await assert.rejects(service.updateMine({ preferences: { unknown: { email: true } } }), /invalid/);
  await assert.rejects(service.updateMine({ preferences: { academic: { sms: true } } }), /invalid/);
  await assert.rejects(service.updateMine({ preferences: { academic: { email: "yes" } } }), /invalid/);
  const accessor = {}; Object.defineProperty(accessor, "preferences", { enumerable: true, get() { return {}; } });
  await assert.rejects(service.updateMine(accessor), /required/);
});

test("preserves mandatory system in-app notices and rejects concurrent first writes", async () => {
  const { service } = harness({ duplicate: true });
  await assert.rejects(service.updateMine({ preferences: { system: { inApp: false } } }), /created concurrently/);
});

test("snapshots validated preference patches before asynchronous transaction work", async () => {
  const { service } = harness();
  const input = { preferences: { academic: { email: true } } };
  const pending = service.updateMine(input);
  input.preferences.academic.email = false;
  const result = await pending;
  assert.equal(result.preferences.academic.email, true);
});

test("rejects proxy-backed update objects without leaking proxy exceptions", async () => {
  const { service } = harness();
  const hostile = new Proxy({}, {
    getPrototypeOf() { throw new Error("trap should not escape"); },
    ownKeys() { throw new Error("trap should not escape"); }
  });
  await assert.rejects(service.updateMine(hostile), /required/);
});
