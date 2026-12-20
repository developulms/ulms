const test = require("node:test");
const assert = require("node:assert/strict");
const { createApiCredentialMetadata, createApiCredentialRevocation } = require("../dist/developer/api-credential-service-policy");
const valid = {
  credentialId: "cred-001", tenantId: "tenant-1", ownerUserId: "user-2", clientId: "client-3",
  secretHash: "a".repeat(64), secretSuffix: "9xK2", scopes: ["courses:read", "results:read"],
  rateLimit: { requests: 500, windowSeconds: 60 },
  issuedAt: "2026-12-01T10:00:00Z", expiresAt: "2027-06-01T10:00:00Z"
};
test("creates immutable tenant-bound scoped credential metadata", () => {
  const credential = createApiCredentialMetadata(valid);
  assert.equal(credential.schemaVersion, 1);
  assert.equal(credential.status, "active");
  assert.equal(credential.tenantId, valid.tenantId);
  assert.ok(Object.isFrozen(credential));
  assert.ok(Object.isFrozen(credential.scopes));
  assert.ok(Object.isFrozen(credential.rateLimit));
});
test("rejects raw secrets, unknown fields and malformed identifiers", () => {
  assert.throws(() => createApiCredentialMetadata({ ...valid, secret: "raw-secret" }), TypeError);
  assert.throws(() => createApiCredentialMetadata({ ...valid, tenantId: "../tenant" }), TypeError);
  assert.throws(() => createApiCredentialMetadata({ ...valid, secretHash: "not-a-hash" }), TypeError);
  assert.throws(() => createApiCredentialMetadata({ ...valid, secretSuffix: "abc" }), TypeError);
});
test("requires explicit unique non-wildcard scopes", () => {
  assert.throws(() => createApiCredentialMetadata({ ...valid, scopes: [] }), TypeError);
  assert.throws(() => createApiCredentialMetadata({ ...valid, scopes: ["courses:read", "courses:read"] }), TypeError);
  assert.throws(() => createApiCredentialMetadata({ ...valid, scopes: ["*"] }), TypeError);
  assert.throws(() => createApiCredentialMetadata({ ...valid, scopes: ["admin:*"] }), TypeError);
  assert.throws(() => createApiCredentialMetadata({ ...valid, scopes: ["invalid scope"] }), TypeError);
});
test("bounds rate limits and credential lifetime", () => {
  assert.throws(() => createApiCredentialMetadata({ ...valid, rateLimit: { requests: 0, windowSeconds: 60 } }), TypeError);
  assert.throws(() => createApiCredentialMetadata({ ...valid, rateLimit: { requests: 100001, windowSeconds: 60 } }), TypeError);
  assert.throws(() => createApiCredentialMetadata({ ...valid, expiresAt: "2026-12-01T09:00:00Z" }), TypeError);
  assert.throws(() => createApiCredentialMetadata({ ...valid, expiresAt: "2028-01-01T10:00:00Z" }), TypeError);
});
test("rejects normalized impossible calendar timestamps", () => {
  assert.throws(() => createApiCredentialMetadata({ ...valid, issuedAt: "2026-02-30T10:00:00Z" }), TypeError);
  assert.throws(() => createApiCredentialMetadata({ ...valid, expiresAt: "2027-01-01T10:00:00.1Z" }), TypeError);
});
test("rotation references a distinct prior credential", () => {
  assert.equal(createApiCredentialMetadata({ ...valid, rotatesCredentialId: "cred-old" }).rotatesCredentialId, "cred-old");
  assert.throws(() => createApiCredentialMetadata({ ...valid, rotatesCredentialId: "cred-001" }), TypeError);
});
test("validates immutable revocation evidence with audit reference", () => {
  const revoked = createApiCredentialRevocation({
    credentialId: "cred-001", revokedBy: "user-2", revokedAt: "2026-12-20T11:00:00Z",
    reason: "Credential rotation", auditReference: "audit-99"
  });
  assert.equal(revoked.schemaVersion, 1);
  assert.ok(Object.isFrozen(revoked));
  assert.throws(() => createApiCredentialRevocation({
    credentialId: "cred-001", revokedBy: "user-2", revokedAt: "invalid",
    reason: "Revocation", auditReference: "audit-99"
  }), TypeError);
  assert.throws(() => createApiCredentialRevocation({
    credentialId: "cred-001", revokedBy: "user-2", revokedAt: "2026-12-20T11:00:00Z",
    reason: "", auditReference: ""
  }), TypeError);
});
