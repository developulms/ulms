const test = require("node:test");
const assert = require("node:assert/strict");
const {
  createDeveloperApiCredential,
  evaluateDeveloperApiCredentialUse,
  evaluateDeveloperApiCredentialRotation
} = require("../dist/developer/developer-api-credential-policy");

const valid = {
  credentialId: "credential-001",
  tenantId: "tenant-a",
  developerId: "developer-001",
  clientId: "client-001",
  tokenDigest: "a".repeat(64),
  scopes: ["courses:read", "grades:read"],
  allowedApiMajorVersions: [1, 2],
  quota: { requests: 100, windowSeconds: 60 },
  issuedAt: "2026-12-01T00:00:00Z",
  expiresAt: "2027-06-01T00:00:00Z",
  status: "active",
  version: 1
};
const request = (overrides = {}) => ({
  tenantId: "tenant-a",
  requiredScopes: ["courses:read"],
  apiMajorVersion: 2,
  now: "2026-12-22T12:00:20Z",
  usage: { windowStartedAt: "2026-12-22T12:00:00Z", requestsUsed: 20 },
  ...overrides
});

test("creates immutable tenant-bound credential metadata without raw secrets", () => {
  const credential = createDeveloperApiCredential(valid);
  assert.equal(credential.schemaVersion, 1);
  assert.equal(credential.tenantId, "tenant-a");
  assert.equal(Object.isFrozen(credential), true);
  assert.equal(Object.isFrozen(credential.scopes), true);
  assert.equal(Object.isFrozen(credential.quota), true);
  assert.equal("token" in credential, false);
});

test("rejects unknown fields, raw secrets, wildcards and malformed digests", () => {
  assert.throws(() => createDeveloperApiCredential({ ...valid, token: "raw-secret" }), TypeError);
  assert.throws(() => createDeveloperApiCredential({ ...valid, scopes: ["*"] }), TypeError);
  assert.throws(() => createDeveloperApiCredential({ ...valid, scopes: ["courses:read", "courses:read"] }), TypeError);
  assert.throws(() => createDeveloperApiCredential({ ...valid, tokenDigest: "not-a-digest" }), TypeError);
  assert.throws(() => createDeveloperApiCredential({ ...valid, quota: { requests: 0, windowSeconds: 60 } }), TypeError);
});

test("rejects invalid tenant IDs, versions, lifecycle and expiry windows", () => {
  assert.throws(() => createDeveloperApiCredential({ ...valid, tenantId: "../other" }), TypeError);
  assert.throws(() => createDeveloperApiCredential({ ...valid, version: 0 }), TypeError);
  assert.throws(() => createDeveloperApiCredential({ ...valid, status: "active", revokedAt: "2026-12-02T00:00:00Z" }), TypeError);
  assert.throws(() => createDeveloperApiCredential({ ...valid, status: "revoked" }), TypeError);
  assert.throws(() => createDeveloperApiCredential({ ...valid, expiresAt: "2026-11-30T00:00:00Z" }), TypeError);
  assert.throws(() => createDeveloperApiCredential({ ...valid, expiresAt: "2028-01-01T00:00:00Z" }), TypeError);
});

test("allows a tenant-matched request with all required scopes and remaining quota", () => {
  const result = evaluateDeveloperApiCredentialUse(createDeveloperApiCredential(valid), request());
  assert.equal(result.allowed, true);
  assert.equal(result.remainingAfterRequest, 79);
  assert.equal(result.windowStartedAt, "2026-12-22T12:00:00.000Z");
  assert.equal(result.windowResetsAt, "2026-12-22T12:01:00.000Z");
});

test("fails closed for tenant mismatch, inactive, expired, not-yet-valid and disallowed API version", () => {
  const credential = createDeveloperApiCredential(valid);
  assert.equal(evaluateDeveloperApiCredentialUse(credential, request({ tenantId: "tenant-b" })).reason, "tenant_mismatch");
  assert.equal(evaluateDeveloperApiCredentialUse(createDeveloperApiCredential({ ...valid, status: "suspended" }), request()).reason, "credential_not_active");
  assert.equal(evaluateDeveloperApiCredentialUse(createDeveloperApiCredential({ ...valid, expiresAt: "2026-12-22T12:00:00Z" }), request()).reason, "credential_expired");
  assert.equal(evaluateDeveloperApiCredentialUse(createDeveloperApiCredential({ ...valid, issuedAt: "2026-12-22T12:01:00Z" }), request()).reason, "credential_not_yet_valid");
  assert.equal(evaluateDeveloperApiCredentialUse(credential, request({ apiMajorVersion: 3 })).reason, "api_version_not_allowed");
});

test("enforces explicit scopes and rejects usage above the bounded quota", () => {
  const credential = createDeveloperApiCredential(valid);
  assert.equal(evaluateDeveloperApiCredentialUse(credential, request({ requiredScopes: ["grades:write"] })).reason, "insufficient_scope");
  assert.equal(evaluateDeveloperApiCredentialUse(credential, request({ usage: { windowStartedAt: "2026-12-22T12:00:00Z", requestsUsed: 100 } })).reason, "quota_exceeded");
  assert.equal(evaluateDeveloperApiCredentialUse(credential, request({ usage: { windowStartedAt: "2026-12-22T12:00:30Z", requestsUsed: 0 } })).reason, "quota_window_from_future");
});

test("starts a fresh fixed UTC epoch window when the usage record is stale", () => {
  const result = evaluateDeveloperApiCredentialUse(createDeveloperApiCredential(valid), request({
    usage: { windowStartedAt: "2026-12-22T11:59:00Z", requestsUsed: 100 }
  }));
  assert.equal(result.allowed, true);
  assert.equal(result.remainingAfterRequest, 99);
});

test("rotates only within the same tenant/client identity with a new digest and next version", () => {
  const current = createDeveloperApiCredential(valid);
  const replacement = createDeveloperApiCredential({
    ...valid, tokenDigest: "b".repeat(64), issuedAt: "2026-12-22T12:00:00Z",
    expiresAt: "2027-06-22T12:00:00Z", version: 2
  });
  const result = evaluateDeveloperApiCredentialRotation(current, replacement);
  assert.equal(result.allowed, true);
  assert.equal(result.credential.version, 2);
  assert.equal(evaluateDeveloperApiCredentialRotation(current, createDeveloperApiCredential(valid)).reason, "credential_version_not_incremented");
  assert.equal(evaluateDeveloperApiCredentialRotation(current, createDeveloperApiCredential({ ...valid, tokenDigest: valid.tokenDigest, issuedAt: "2026-12-22T12:00:00Z", version: 2 })).reason, "token_digest_not_rotated");
  assert.equal(evaluateDeveloperApiCredentialRotation(current, createDeveloperApiCredential({ ...valid, tenantId: "tenant-b", tokenDigest: "b".repeat(64), issuedAt: "2026-12-22T12:00:00Z", version: 2 })).reason, "credential_ownership_changed");
});

test("does not claim to enforce atomic rate limits or authenticate the bearer token", () => {
  const source = require("node:fs").readFileSync(require("node:path").join(__dirname, "../src/developer/developer-api-credential-policy.ts"), "utf8");
  assert.match(source, /not a token issuer, digest verifier, persistence layer or atomic limiter/);
  assert.match(source, /Atomic quota consumption must be/);
});
