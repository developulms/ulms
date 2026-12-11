import test from "node:test";
import assert from "node:assert/strict";
import { isTenantDemoFixture } from "./tenant-demo-fixture-contract.mjs";

const id = "123e4567-e89b-42d3-a456-426614174000";
const valid = {
  datasetId: id, name: "ULMS autonomous test fixtures", description: "Fictional data", environment: "TEST",
  records: [{ fixtureId: "demo-student-001", entityType: "student", demoOnly: true,
    displayName: "Avery Example", attributes: { studentNumber: "DEMO-STU-001", active: true, score: 1 } }]
};

test("accepts a complete synthetic fixture manifest for the requested dataset", () => {
  assert.equal(isTenantDemoFixture(valid, id), true);
});
test("rejects a dataset identifier mismatch", () => {
  assert.equal(isTenantDemoFixture(valid, "another-dataset"), false);
});
test("rejects non-demo records", () => {
  assert.equal(isTenantDemoFixture({ ...valid, records: [{ ...valid.records[0], demoOnly: false }] }), false);
});
test("rejects missing records and unsupported environments", () => {
  assert.equal(isTenantDemoFixture({ ...valid, records: [] }), false);
  assert.equal(isTenantDemoFixture({ ...valid, environment: "PRODUCTION" }), false);
});
test("rejects non-primitive fixture attributes", () => {
  assert.equal(isTenantDemoFixture({ ...valid, records: [{ ...valid.records[0], attributes: { nested: {} } }] }), false);
});
