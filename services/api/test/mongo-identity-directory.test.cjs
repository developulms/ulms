const test = require("node:test");
const assert = require("node:assert/strict");
const { MongoIdentityDirectory } = require("../dist/authentication/mongo-identity-directory");

function directoryFor(rows, connected = true, revokedRows = [], failRevocationRead = false, subjectRevocations = []) {
  let capturedPipeline;
  const mongo = {
    isConnected: connected,
    db: {
      collection(name) {
        if (name === "tenant_memberships") {
          return {
            aggregate(pipeline) {
              capturedPipeline = pipeline;
              return { toArray: async () => rows };
            }
          };
        }
        if (name === "platform_token_revocations") {
          return {
            findOne: async (filter) => {
              if (failRevocationRead) throw new Error("revocation store unavailable");
              return revokedRows.find((row) =>
                row._id === filter._id &&
                row.subjectId === filter.subjectId &&
                row.expiresAt > filter.expiresAt.$gt
              ) ?? null;
            }
          };
        }
        if (name === "platform_subject_revocations") {
          return {
            findOne: async (filter) => {
              if (failRevocationRead) throw new Error("subject revocation store unavailable");
              return subjectRevocations.find((row) =>
                row._id === filter._id &&
                row.revokedBefore >= filter.revokedBefore.$gte
              ) ?? null;
            }
          };
        }
        throw new Error("Unexpected collection: " + name);
      }
    }
  };
  return {
    directory: new MongoIdentityDirectory(mongo),
    getPipeline: () => capturedPipeline
  };
}

const rows = [
  {
    tenantId: "university-a",
    roles: ["student"],
    permissions: ["learning.content.read"],
    attributes: { faculty: "science" }
  },
  {
    tenantId: "university-b",
    roles: ["lecturer"],
    permissions: ["academic.course.read"],
    attributes: { faculty: "engineering" }
  }
];

test("identity directory selects only the requested tenant's entitlements", async () => {
  const { directory, getPipeline } = directoryFor(rows);
  const principal = await directory.resolve("user-1", "university-b", true);
  assert.deepEqual(principal.tenantIds, ["university-a", "university-b"]);
  assert.equal(principal.activeTenantId, "university-b");
  assert.deepEqual(principal.roles, ["lecturer"]);
  assert.deepEqual(principal.permissions, ["academic.course.read"]);
  assert.equal(principal.attributes.faculty, "engineering");
  assert.equal(principal.mfaVerified, true);
  assert.equal(Object.isFrozen(principal), true);
  assert.equal(Object.isFrozen(principal.tenantIds), true);
  assert.equal(getPipeline().some(stage => stage.$lookup?.from === "tenant_registry"), true);
});

test("multi-tenant identities without a selection receive no unioned entitlements", async () => {
  const { directory } = directoryFor(rows);
  const principal = await directory.resolve("user-1");
  assert.deepEqual(principal.tenantIds, ["university-a", "university-b"]);
  assert.equal(principal.activeTenantId, undefined);
  assert.equal(principal.roles, undefined);
  assert.equal(principal.permissions, undefined);
});

test("identity directory rejects tenant hints outside active memberships", async () => {
  const { directory } = directoryFor(rows);
  assert.equal(await directory.resolve("user-1", "university-c"), null);
});

test("identity directory fails closed for malformed membership records", async () => {
  const { directory } = directoryFor([{ tenantId: "university-a", roles: ["admin"], permissions: ["*"] }]);
  assert.equal(await directory.resolve("user-1", "university-a"), null);
});

test("identity directory reports unconfigured MongoDB as unavailable", async () => {
  const { directory } = directoryFor(rows, false);
  assert.equal(directory.isConfigured(), false);
  assert.equal(await directory.resolve("user-1", "university-a"), null);
});

test("identity directory rejects an active revoked token identifier", async () => {
  const { directory } = directoryFor(rows, true, [{
    _id: "token-1",
    subjectId: "user-1",
    expiresAt: new Date(Date.now() + 60_000)
  }]);
  assert.equal(await directory.isTokenRevoked("token-1", "user-1", Math.floor(Date.now() / 1000)), true);
  assert.equal(await directory.isTokenRevoked("token-1", "user-2", Math.floor(Date.now() / 1000)), false);
});

test("identity directory ignores expired revocation records", async () => {
  const { directory } = directoryFor(rows, true, [{
    _id: "token-1",
    subjectId: "user-1",
    expiresAt: new Date(Date.now() - 60_000)
  }]);
  assert.equal(await directory.isTokenRevoked("token-1", "user-1", Math.floor(Date.now() / 1000)), false);
});

test("identity directory fails closed when revocation storage is unavailable", async () => {
  const { directory } = directoryFor(rows, true, [], true);
  assert.equal(await directory.isTokenRevoked("token-1", "user-1", Math.floor(Date.now() / 1000)), true);
});

test("identity directory fails closed when MongoDB is unavailable for revocation checks", async () => {
  const { directory } = directoryFor(rows, false);
  assert.equal(await directory.isTokenRevoked("token-1", "user-1", Math.floor(Date.now() / 1000)), true);
});

test("identity directory rejects tokens issued before the subject-wide revocation cutoff", async () => {
  const now = new Date();
  const { directory } = directoryFor(rows, true, [], false, [{
    _id: "user-1",
    revokedBefore: now
  }]);
  assert.equal(await directory.isTokenRevoked("new-jti", "user-1", Math.floor((now.getTime() - 1000) / 1000)), true);
  assert.equal(await directory.isTokenRevoked("new-jti", "user-1", Math.floor((now.getTime() + 2000) / 1000)), false);
});

