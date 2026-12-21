const test = require("node:test");
const assert = require("node:assert/strict");
const { evaluateOfflineConflict } = require("../dist/offline/offline-conflict-policy");

const base = {
  tenantId: "tenant-a",
  resourceId: "resource-42",
  mutationId: "mutation-001",
  resourceType: "draft_note",
  baseVersion: 4,
  serverVersion: 4,
  localChangedFields: ["body", "title"],
  serverChangedFields: []
};

test("applies a local mutation when the authoritative server version has not changed", () => {
  const result = evaluateOfflineConflict(base);
  assert.equal(result.decision, "APPLY_LOCAL");
  assert.equal(result.reason, "SERVER_VERSION_UNCHANGED");
  assert.equal(Object.isFrozen(result), true);
  assert.equal(Object.isFrozen(result.conflictingFields), true);
});

test("merges disjoint changes only for explicitly low-risk resource types", () => {
  const result = evaluateOfflineConflict({
    ...base,
    serverVersion: 5,
    serverChangedFields: ["colour", "pinned"]
  });
  assert.equal(result.decision, "MERGE_DISJOINT_FIELDS");
  assert.deepEqual(result.conflictingFields, []);
});

test("requires manual review when the server change set is unavailable", () => {
  const result = evaluateOfflineConflict({
    ...base,
    serverVersion: 5,
    serverChangedFields: []
  });
  assert.equal(result.decision, "MANUAL_REVIEW");
  assert.equal(result.reason, "SERVER_CHANGE_SET_UNAVAILABLE");
});

test("requires manual review when low-risk fields overlap", () => {
  const result = evaluateOfflineConflict({
    ...base,
    serverVersion: 5,
    serverChangedFields: ["body", "pinned"]
  });
  assert.equal(result.decision, "MANUAL_REVIEW");
  assert.equal(result.reason, "OVERLAPPING_FIELD_CHANGES");
  assert.deepEqual(result.conflictingFields, ["body"]);
});

for (const resourceType of ["grade", "transcript", "financial_ledger", "identity", "enrollment", "attendance", "assessment"]) {
  test(`never automatically merges protected resource type: ${resourceType}`, () => {
    const result = evaluateOfflineConflict({
      ...base,
      resourceType,
      serverVersion: 5,
      localChangedFields: ["status"],
      serverChangedFields: ["otherField"]
    });
    assert.equal(result.decision, "MANUAL_REVIEW");
    assert.equal(result.reason, "PROTECTED_OR_NON_MERGEABLE_RESOURCE");
  });
}

test("does not use timestamps or last-write-wins to resolve conflicts", () => {
  const result = evaluateOfflineConflict({
    ...base,
    resourceType: "grade",
    serverVersion: 100,
    localChangedFields: ["score"],
    serverChangedFields: ["score"]
  });
  assert.equal(result.decision, "MANUAL_REVIEW");
  assert.equal(result.reason, "OVERLAPPING_FIELD_CHANGES");
});

test("rejects cross-tenant/malformed identifiers, invalid versions and duplicate fields", () => {
  assert.throws(() => evaluateOfflineConflict({ ...base, tenantId: "tenant id" }), TypeError);
  assert.throws(() => evaluateOfflineConflict({ ...base, serverVersion: 3 }), TypeError);
  assert.throws(() => evaluateOfflineConflict({ ...base, baseVersion: -1 }), TypeError);
  assert.throws(() => evaluateOfflineConflict({ ...base, localChangedFields: [] }), TypeError);
  assert.throws(() => evaluateOfflineConflict({ ...base, localChangedFields: ["body", "body"] }), TypeError);
  assert.throws(() => evaluateOfflineConflict({ ...base, serverChangedFields: ["unsafe field"] }), TypeError);
});
