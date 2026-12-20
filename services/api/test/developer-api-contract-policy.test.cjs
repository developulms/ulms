const test = require("node:test");
const assert = require("node:assert/strict");
const { createDeveloperApiContract } = require("../dist/developer/developer-api-contract-policy");

const valid = {
  contractId: "course.read", version: "2.1.0", method: "GET",
  route: "/api/v2/courses/{courseId}", requiredScopes: ["courses:read"],
  rateLimit: { requests: 120, windowSeconds: 60 },
  requestSchemaRef: "CourseReadRequest.v2", responseSchemaRef: "CourseReadResponse.v2",
  status: "active", idempotencyRequired: false
};

test("creates immutable, versioned, explicitly scoped API contract", () => {
  const contract = createDeveloperApiContract(valid);
  assert.equal(contract.schemaVersion, 1);
  assert.equal(contract.route, valid.route);
  assert.equal(Object.isFrozen(contract), true);
  assert.equal(Object.isFrozen(contract.requiredScopes), true);
  assert.equal(Object.isFrozen(contract.rateLimit), true);
});

test("rejects unknown fields and malformed identifiers or semantic versions", () => {
  assert.throws(() => createDeveloperApiContract({ ...valid, apiKey: "secret" }), TypeError);
  assert.throws(() => createDeveloperApiContract({ ...valid, contractId: "../other" }), TypeError);
  assert.throws(() => createDeveloperApiContract({ ...valid, version: "v2" }), TypeError);
});

test("route major version must match semantic contract major", () => {
  assert.throws(() => createDeveloperApiContract({ ...valid, route: "/api/v1/courses" }), TypeError);
  assert.throws(() => createDeveloperApiContract({ ...valid, route: "/courses" }), TypeError);
  assert.throws(() => createDeveloperApiContract({ ...valid, route: "/api/v2/courses?tenant=1" }), TypeError);
});

test("requires unique explicit scopes and bounded rate limits", () => {
  assert.throws(() => createDeveloperApiContract({ ...valid, requiredScopes: [] }), TypeError);
  assert.throws(() => createDeveloperApiContract({ ...valid, requiredScopes: ["courses:read", "courses:read"] }), TypeError);
  assert.throws(() => createDeveloperApiContract({ ...valid, requiredScopes: ["*"] }), TypeError);
  assert.throws(() => createDeveloperApiContract({ ...valid, rateLimit: { requests: 0, windowSeconds: 60 } }), TypeError);
  assert.throws(() => createDeveloperApiContract({ ...valid, rateLimit: { requests: 100, windowSeconds: 90000 } }), TypeError);
});

test("mutating methods require explicit idempotency", () => {
  for (const method of ["POST", "PUT", "PATCH", "DELETE"]) {
    assert.throws(() => createDeveloperApiContract({ ...valid, method, idempotencyRequired: false }), TypeError);
  }
  assert.equal(createDeveloperApiContract({ ...valid, method: "POST", idempotencyRequired: true }).idempotencyRequired, true);
});

test("validates deprecation and sunset chronology", () => {
  const deprecated = { ...valid, status: "deprecated", deprecatedAt: "2026-12-01T00:00:00Z", sunsetAt: "2027-01-01T00:00:00Z" };
  assert.equal(createDeveloperApiContract(deprecated).status, "deprecated");
  assert.throws(() => createDeveloperApiContract({ ...valid, status: "sunset", deprecatedAt: "2027-01-01T00:00:00Z", sunsetAt: "2026-12-01T00:00:00Z" }), TypeError);
  assert.throws(() => createDeveloperApiContract({ ...valid, status: "active", deprecatedAt: "2026-12-01T00:00:00Z" }), TypeError);
  assert.throws(() => createDeveloperApiContract({ ...valid, status: "sunset", deprecatedAt: "invalid", sunsetAt: "2027-01-01T00:00:00Z" }), TypeError);
});
