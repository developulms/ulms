const test = require("node:test");
const assert = require("node:assert/strict");
const { PlatformDemoDataApprovalRepository } = require("../dist/platform-admin/platform-demo-data-approval.repository");

test("demo dataset state lookup rejects non-UUID input before querying MongoDB", async () => {
  const calls = [];
  const repository = new PlatformDemoDataApprovalRepository({
    db: { collection: name => ({ findOne: (filter, options) => { calls.push({ name, filter, options }); return Promise.resolve(null); } }) }
  });
  await assert.rejects(repository.findDatasetState({ $ne: null }, {}), /validated demo dataset UUID/);
  assert.equal(calls.length, 0);
});

test("demo dataset state lookup binds a validated UUID as a literal equality value", async () => {
  const calls = [];
  const repository = new PlatformDemoDataApprovalRepository({
    db: { collection: name => ({ findOne: (filter, options) => { calls.push({ name, filter, options }); return Promise.resolve({ enabled: false, hidden: true }); } }) }
  });
  const session = {};
  const datasetId = "2c8a9d8b-3b4e-4e8d-9f22-6b6c4a9f0137";
  const result = await repository.findDatasetState(datasetId, session);
  assert.deepEqual(result, { enabled: false, hidden: true });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].name, "platform_demo_datasets");
  assert.deepEqual(calls[0].filter, { datasetId: { $eq: datasetId } });
  assert.equal(calls[0].options.session, session);
});

test("demo dataset lifecycle updates are state-guarded and restricted to TEST/SANDBOX", async () => {
  const calls = [];
  const repository = new PlatformDemoDataApprovalRepository({
    db: { collection: name => ({ updateOne: async (filter, update, options) => { calls.push({ name, filter, update, options }); return { modifiedCount: 1 }; } }) }
  });
  const session = {};
  const now = new Date();
  for (const [action, expected, changed] of [
    ["enable", { enabled: false }, { enabled: true }],
    ["disable", { enabled: true }, { enabled: false }],
    ["hide", { hidden: false }, { hidden: true }],
    ["unhide", { hidden: true }, { hidden: false }]
  ]) {
    assert.equal(await repository.transitionDataset("2c8a9d8b-3b4e-4e8d-9f22-6b6c4a9f0137", action, "platform-admin-1", now, session), true);
    const call = calls.at(-1);
    assert.deepEqual(call.filter, { datasetId: "2c8a9d8b-3b4e-4e8d-9f22-6b6c4a9f0137", environment: { $in: ["TEST", "SANDBOX"] }, ...expected });
    assert.deepEqual(call.update.$set, { ...changed, updatedAt: now, updatedBy: "platform-admin-1" });
    assert.equal(call.options.session, session);
  }
});

test("demo dataset removal requires the dataset to be disabled and hidden", async () => {
  const calls = [];
  const repository = new PlatformDemoDataApprovalRepository({
    db: { collection: name => ({ deleteOne: async (filter, options) => { calls.push({ name, filter, options }); return { deletedCount: 1 }; } }) }
  });
  const session = {};
  assert.equal(await repository.removeDataset("2c8a9d8b-3b4e-4e8d-9f22-6b6c4a9f0137", session), true);
  assert.deepEqual(calls[0].filter, { datasetId: "2c8a9d8b-3b4e-4e8d-9f22-6b6c4a9f0137", environment: { $in: ["TEST", "SANDBOX"] }, enabled: false, hidden: true });
  assert.equal(calls[0].options.session, session);
});

test("approval execution consumes only an unexpired independently approved request once", async () => {
  const calls = [];
  const repository = new PlatformDemoDataApprovalRepository({
    db: { collection: name => ({ updateOne: async (filter, update, options) => { calls.push({ name, filter, update, options }); return { modifiedCount: 1 }; } }) }
  });
  const now = new Date();
  const session = {};
  assert.equal(await repository.markExecuted("approval-1", "requester-1", now, session), true);
  assert.deepEqual(calls[0].filter, { approvalId: "approval-1", requestedBy: "requester-1", status: "APPROVED", expiresAt: { $gt: now }, decidedBy: { $ne: "requester-1" } });
  assert.deepEqual(calls[0].update.$set, { status: "EXECUTED", executedAt: now, executedBy: "requester-1" });
  assert.equal(calls[0].options.session, session);
});
