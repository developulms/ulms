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


test("rejects proxy-backed conflict records and changed-field arrays before invoking traps",()=>{
 let invoked=false;
 const proxyInput=new Proxy(base,{get(){invoked=true;throw new Error("conflict input trap must not execute");},ownKeys(){invoked=true;throw new Error("conflict keys trap must not execute");}});
 assert.throws(()=>evaluateOfflineConflict(proxyInput),TypeError);
 assert.equal(invoked,false);
 const proxyLocal=new Proxy(["body"],{get(){invoked=true;throw new Error("local fields trap must not execute");}});
 assert.throws(()=>evaluateOfflineConflict({...base,localChangedFields:proxyLocal}),TypeError);
 assert.equal(invoked,false);
 const proxyServer=new Proxy(["title"],{getOwnPropertyDescriptor(){invoked=true;throw new Error("server fields trap must not execute");}});
 assert.throws(()=>evaluateOfflineConflict({...base,serverChangedFields:proxyServer}),TypeError);
 assert.equal(invoked,false);
 const accessor={...base};
 Object.defineProperty(accessor,"tenantId",{enumerable:true,get(){invoked=true;return "tenant-a";}});
 assert.throws(()=>evaluateOfflineConflict(accessor),TypeError);
 assert.equal(invoked,false);
 const sparse=[];sparse.length=1;
 assert.throws(()=>evaluateOfflineConflict({...base,localChangedFields:sparse}),TypeError);
});


test("rejects revoked Proxy records and changed-field arrays as controlled policy errors",()=>{
 const revokedRecord=Proxy.revocable(base,{});revokedRecord.revoke();
 assert.throws(()=>evaluateOfflineConflict(revokedRecord.proxy),TypeError);
 const revokedLocal=Proxy.revocable(["body"],{});revokedLocal.revoke();
 assert.throws(()=>evaluateOfflineConflict({...base,localChangedFields:revokedLocal.proxy}),TypeError);
 const revokedServer=Proxy.revocable(["title"],{});revokedServer.revoke();
 assert.throws(()=>evaluateOfflineConflict({...base,serverChangedFields:revokedServer.proxy}),TypeError);
});

\ntest("rejects prototype-sensitive and malformed dotted field paths before merge decisions", () => {
  for (const field of ["constructor", "prototype", "profile.constructor", "profile.prototype", "profile..name", "profile."]) {
    assert.throws(() => evaluateOfflineConflict({
      ...base,
      serverVersion: 5,
      localChangedFields: [field],
      serverChangedFields: ["otherField"]
    }), TypeError, field);
    assert.throws(() => evaluateOfflineConflict({
      ...base,
      serverVersion: 5,
      localChangedFields: ["safeField"],
      serverChangedFields: [field]
    }), TypeError, field);
  }
  const safe = evaluateOfflineConflict({
    ...base,
    serverVersion: 5,
    localChangedFields: ["profile.displayName"],
    serverChangedFields: ["profile.timezone"]
  });
  assert.equal(safe.decision, "MERGE_DISJOINT_FIELDS");
});
