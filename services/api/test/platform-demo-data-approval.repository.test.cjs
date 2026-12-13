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
